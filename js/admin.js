// Firebase modules
import { 
    collection, 
    getDocs, 
    query, 
    where, 
    orderBy,
    limit,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import { 
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Global variables
let currentUser = null;
let userData = null;
let allUsers = [];
let filteredUsers = [];
let selectedUsers = [];
let currentPage = 1;
let usersPerPage = 10;

// Available permissions
const availablePermissions = {
    'projects_view': 'عرض المشاريع',
    'projects_create': 'إنشاء المشاريع',
    'projects_edit': 'تعديل المشاريع',
    'projects_delete': 'حذف المشاريع',
    'tasks_view': 'عرض المهام',
    'tasks_create': 'إنشاء المهام',
    'tasks_edit': 'تعديل المهام',
    'tasks_delete': 'حذف المهام',
    'users_view': 'عرض المستخدمين',
    'users_create': 'إنشاء المستخدمين',
    'users_edit': 'تعديل المستخدمين',
    'users_delete': 'حذف المستخدمين',
    'attendance_view': 'عرض الدوام',
    'attendance_manage': 'إدارة الدوام',
    'reports_view': 'عرض التقارير',
    'reports_create': 'إنشاء التقارير',
    'files_view': 'عرض الملفات',
    'files_upload': 'رفع الملفات',
    'files_delete': 'حذف الملفات',
    'settings_view': 'عرض الإعدادات',
    'settings_edit': 'تعديل الإعدادات'
};

// Permission templates
const permissionTemplates = {
    admin: {
        name: 'مدير عام',
        description: 'صلاحيات كاملة لجميع الأقسام',
        permissions: Object.keys(availablePermissions),
        icon: 'user-shield'
    },
    manager: {
        name: 'مدير تنفيذي',
        description: 'إدارة المشاريع والمهام والموظفين',
        permissions: [
            'projects_view', 'projects_create', 'projects_edit',
            'tasks_view', 'tasks_create', 'tasks_edit',
            'users_view', 'users_edit',
            'attendance_view', 'attendance_manage',
            'reports_view', 'reports_create',
            'files_view', 'files_upload'
        ],
        icon: 'user-tie'
    },
    employee: {
        name: 'موظف',
        description: 'عرض المشاريع والمهام وإدارة الدوام',
        permissions: [
            'projects_view',
            'tasks_view', 'tasks_edit',
            'attendance_view',
            'files_view'
        ],
        icon: 'user'
    },
    team_leader: {
        name: 'قائد فريق',
        description: 'إدارة المهام والفريق',
        permissions: [
            'projects_view',
            'tasks_view', 'tasks_create', 'tasks_edit',
            'users_view',
            'attendance_view',
            'reports_view',
            'files_view', 'files_upload'
        ],
        icon: 'users'
    }
};

// Initialize admin panel
document.addEventListener('DOMContentLoaded', function() {
    initializeAdmin();
});

// Initialize admin panel
function initializeAdmin() {
    // Check authentication
    onAuthStateChanged(window.auth, (user) => {
        if (user) {
            currentUser = user;
            loadUserData();
        } else {
            window.location.href = 'login.html';
        }
    });

    // Load user data from session
    const sessionData = sessionStorage.getItem('userData');
    if (sessionData) {
        userData = JSON.parse(sessionData);
        checkAdminPermissions();
    }

    // Setup event listeners
    setupEventListeners();
    
    // Load initial data
    loadAdminData();
}

// Load user data
async function loadUserData() {
    try {
        const userQuery = query(
            collection(window.db, 'users'),
            where('email', '==', currentUser.email)
        );
        const userSnapshot = await getDocs(userQuery);
        
        if (!userSnapshot.empty) {
            userData = userSnapshot.docs[0].data();
            checkAdminPermissions();
        }
    } catch (error) {
        console.error('Error loading user data:', error);
    }
}

// Check admin permissions
function checkAdminPermissions() {
    if (!userData || (userData.role !== 'admin' && userData.role !== 'general_manager')) {
        showAlert('ليس لديك صلاحية للوصول إلى هذه الصفحة', 'danger');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 2000);
        return;
    }
}

// Setup event listeners
function setupEventListeners() {
    // Modal close events
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            closeModal(e.target.id);
        }
    });

    // Form submissions
    const addUserForm = document.getElementById('addUserForm');
    if (addUserForm) {
        addUserForm.addEventListener('submit', function(e) {
            e.preventDefault();
            addUser();
        });
    }

    const editUserForm = document.getElementById('editUserForm');
    if (editUserForm) {
        editUserForm.addEventListener('submit', function(e) {
            e.preventDefault();
            updateUser();
        });
    }
}

// Load admin data
async function loadAdminData() {
    try {
        showLoadingState();
        
        // Load all users
        await loadUsers();
        
        // Load statistics
        await loadAdminStats();
        
        // Load permissions matrix
        loadPermissionsMatrix();
        
        // Load offices
        loadOffices();
        
        hideLoadingState();
        
    } catch (error) {
        console.error('Error loading admin data:', error);
        hideLoadingState();
        showAlert('حدث خطأ أثناء تحميل البيانات', 'danger');
    }
}

// Load users
async function loadUsers() {
    try {
        const usersQuery = userData.role === 'admin' 
            ? collection(window.db, 'users')
            : query(collection(window.db, 'users'), where('office', '==', userData.office));
        
        const usersSnapshot = await getDocs(usersQuery);
        
        allUsers = usersSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        filteredUsers = [...allUsers];
        displayUsers();
        
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

// Load admin statistics
async function loadAdminStats() {
    try {
        const adminCount = allUsers.filter(user => user.role === 'admin').length;
        const managerCount = allUsers.filter(user => user.role === 'manager').length;
        const employeeCount = allUsers.filter(user => user.role === 'employee' || user.role === 'team_leader').length;
        
        // Update UI with animation
        animateStatNumber('totalAdmins', adminCount);
        animateStatNumber('totalManagers', managerCount);
        animateStatNumber('totalEmployees', employeeCount);
        
    } catch (error) {
        console.error('Error loading admin stats:', error);
    }
}

// Animate stat numbers
function animateStatNumber(elementId, targetNumber) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const startNumber = 0;
    const duration = 1000;
    const startTime = performance.now();
    
    function updateNumber(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeOutQuart = 1 - Math.pow(1 - progress, 4);
        
        const currentNumber = Math.floor(startNumber + (targetNumber - startNumber) * easeOutQuart);
        element.textContent = currentNumber;
        
        if (progress < 1) {
            requestAnimationFrame(updateNumber);
        }
    }
    
    requestAnimationFrame(updateNumber);
}

// Display users
function displayUsers() {
    const tbody = document.getElementById('usersTableBody');
    const startIndex = (currentPage - 1) * usersPerPage;
    const endIndex = startIndex + usersPerPage;
    const usersToShow = filteredUsers.slice(startIndex, endIndex);
    
    if (usersToShow.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" class="no-data">لا توجد مستخدمين</td></tr>';
        return;
    }
    
    tbody.innerHTML = usersToShow.map(user => `
        <tr class="${selectedUsers.includes(user.id) ? 'selected' : ''}" data-user-id="${user.id}">
            <td>
                <input type="checkbox" class="user-checkbox" value="${user.id}" 
                       ${selectedUsers.includes(user.id) ? 'checked' : ''} 
                       onchange="toggleUserSelection('${user.id}')">
            </td>
            <td>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <div class="user-avatar">${user.name ? user.name.charAt(0).toUpperCase() : 'U'}</div>
                    ${user.name || 'بدون اسم'}
                </div>
            </td>
            <td>${user.email}</td>
            <td><span class="user-role ${user.role}">${getRoleDisplayName(user.role)}</span></td>
            <td>${getOfficeDisplayName(user.office)}</td>
            <td>${user.department || '-'}</td>
            <td><span class="user-status ${user.status || 'active'}">${getStatusDisplayName(user.status)}</span></td>
            <td>${formatDate(user.createdAt)}</td>
            <td>
                <span class="last-activity ${getActivityClass(user.lastActivity)}">
                    ${formatLastActivity(user.lastActivity)}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon view" onclick="viewUser('${user.id}')" title="عرض">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-icon edit" onclick="editUser('${user.id}')" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon delete" onclick="deleteUser('${user.id}')" title="حذف">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
    
    updatePagination();
}

// Update pagination
function updatePagination() {
    const totalPages = Math.ceil(filteredUsers.length / usersPerPage);
    const pagination = document.getElementById('usersPagination');
    
    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }
    
    let paginationHTML = `
        <button onclick="changePage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>
            <i class="fas fa-chevron-right"></i>
        </button>
    `;
    
    // Page numbers
    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        paginationHTML += `
            <button class="${i === currentPage ? 'active' : ''}" onclick="changePage(${i})">
                ${i}
            </button>
        `;
    }
    
    paginationHTML += `
        <button onclick="changePage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>
            <i class="fas fa-chevron-left"></i>
        </button>
        <div class="page-info">
            صفحة ${currentPage} من ${totalPages} (${filteredUsers.length} مستخدم)
        </div>
    `;
    
    pagination.innerHTML = paginationHTML;
}

// Change page
window.changePage = function(page) {
    const totalPages = Math.ceil(filteredUsers.length / usersPerPage);
    if (page >= 1 && page <= totalPages) {
        currentPage = page;
        displayUsers();
    }
};

// Filter users
window.filterUsers = function() {
    const searchTerm = document.getElementById('userSearch').value.toLowerCase();
    const officeFilter = document.getElementById('officeFilter').value;
    const roleFilter = document.getElementById('roleFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;
    
    filteredUsers = allUsers.filter(user => {
        const matchesSearch = !searchTerm || 
            user.name?.toLowerCase().includes(searchTerm) ||
            user.email?.toLowerCase().includes(searchTerm) ||
            user.department?.toLowerCase().includes(searchTerm);
        
        const matchesOffice = !officeFilter || user.office === officeFilter;
        const matchesRole = !roleFilter || user.role === roleFilter;
        const matchesStatus = !statusFilter || (user.status || 'active') === statusFilter;
        
        return matchesSearch && matchesOffice && matchesRole && matchesStatus;
    });
    
    currentPage = 1;
    displayUsers();
};

// Clear filters
window.clearFilters = function() {
    document.getElementById('userSearch').value = '';
    document.getElementById('officeFilter').value = '';
    document.getElementById('roleFilter').value = '';
    document.getElementById('statusFilter').value = '';
    
    filteredUsers = [...allUsers];
    currentPage = 1;
    displayUsers();
};

// Toggle user selection
window.toggleUserSelection = function(userId) {
    const index = selectedUsers.indexOf(userId);
    if (index > -1) {
        selectedUsers.splice(index, 1);
    } else {
        selectedUsers.push(userId);
    }
    
    updateSelectAllCheckbox();
    displayUsers();
};

// Toggle select all
window.toggleSelectAll = function() {
    const selectAllCheckbox = document.getElementById('selectAll');
    const visibleUsers = filteredUsers.slice(
        (currentPage - 1) * usersPerPage,
        currentPage * usersPerPage
    );
    
    if (selectAllCheckbox.checked) {
        visibleUsers.forEach(user => {
            if (!selectedUsers.includes(user.id)) {
                selectedUsers.push(user.id);
            }
        });
    } else {
        visibleUsers.forEach(user => {
            const index = selectedUsers.indexOf(user.id);
            if (index > -1) {
                selectedUsers.splice(index, 1);
            }
        });
    }
    
    displayUsers();
};

// Update select all checkbox
function updateSelectAllCheckbox() {
    const selectAllCheckbox = document.getElementById('selectAll');
    const visibleUsers = filteredUsers.slice(
        (currentPage - 1) * usersPerPage,
        currentPage * usersPerPage
    );
    
    const selectedVisibleUsers = visibleUsers.filter(user => selectedUsers.includes(user.id));
    
    if (selectedVisibleUsers.length === 0) {
        selectAllCheckbox.checked = false;
        selectAllCheckbox.indeterminate = false;
    } else if (selectedVisibleUsers.length === visibleUsers.length) {
        selectAllCheckbox.checked = true;
        selectAllCheckbox.indeterminate = false;
    } else {
        selectAllCheckbox.checked = false;
        selectAllCheckbox.indeterminate = true;
    }
}

// Show add user modal
window.showAddUserModal = function() {
    const modal = document.getElementById('addUserModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    // Generate permissions checkboxes
    generatePermissionsCheckboxes('userPermissions', []);
};

// Generate permissions checkboxes
function generatePermissionsCheckboxes(containerId, selectedPermissions = []) {
    const container = document.getElementById(containerId);
    
    container.innerHTML = Object.entries(availablePermissions).map(([key, label]) => `
        <div class="permission-item">
            <input type="checkbox" id="${containerId}_${key}" value="${key}" 
                   ${selectedPermissions.includes(key) ? 'checked' : ''}>
            <label for="${containerId}_${key}">${label}</label>
        </div>
    `).join('');
}

// Update office options based on role
window.updateOfficeOptions = function() {
    const roleSelect = document.getElementById('userRole');
    const officeSelect = document.getElementById('userOffice');
    
    if (roleSelect.value === 'admin') {
        officeSelect.innerHTML = '<option value="general">الإدارة العامة</option>';
    } else {
        officeSelect.innerHTML = `
            <option value="">اختر المكتب</option>
            <option value="qamishli">القامشلي</option>
            <option value="damascus">دمشق</option>
        `;
    }
};

// Add user
window.addUser = async function() {
    try {
        const name = document.getElementById('userName').value.trim();
        const email = document.getElementById('userEmail').value.trim();
        const password = document.getElementById('userPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const role = document.getElementById('userRole').value;
        const office = document.getElementById('userOffice').value;
        const department = document.getElementById('userDepartment').value.trim();
        const position = document.getElementById('userPosition').value.trim();
        const skillsText = document.getElementById('userSkills').value.trim();
        
        // Validation
        if (!name || !email || !password || !role || !office) {
            showAlert('يرجى ملء جميع الحقول المطلوبة', 'warning');
            return;
        }
        
        if (password !== confirmPassword) {
            showAlert('كلمات المرور غير متطابقة', 'warning');
            return;
        }
        
        if (password.length < 6) {
            showAlert('كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'warning');
            return;
        }
        
        // Get selected permissions
        const permissions = [];
        const checkboxes = document.querySelectorAll('#userPermissions input[type="checkbox"]:checked');
        checkboxes.forEach(checkbox => {
            permissions.push(checkbox.value);
        });
        
        // Parse skills
        const skills = skillsText ? skillsText.split(',').map(skill => skill.trim()).filter(skill => skill) : [];
        
        // Create user in Firebase Auth
        const userCredential = await createUserWithEmailAndPassword(window.auth, email, password);
        const newUser = userCredential.user;
        
        // Create user document in Firestore
        const userData = {
            name,
            email,
            role,
            office,
            department: department || '',
            position: position || '',
            skills,
            permissions,
            status: 'active',
            workload: 0,
            avatar: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            lastActivity: null
        };
        
        await addDoc(collection(window.db, 'users'), userData);
        
        // Close modal and refresh
        closeModal('addUserModal');
        document.getElementById('addUserForm').reset();
        
        showAlert('تم إضافة المستخدم بنجاح', 'success');
        await loadUsers();
        await loadAdminStats();
        
    } catch (error) {
        console.error('Error adding user:', error);
        let errorMessage = 'حدث خطأ أثناء إضافة المستخدم';
        
        switch (error.code) {
            case 'auth/email-already-in-use':
                errorMessage = 'البريد الإلكتروني مستخدم بالفعل';
                break;
            case 'auth/invalid-email':
                errorMessage = 'البريد الإلكتروني غير صالح';
                break;
            case 'auth/weak-password':
                errorMessage = 'كلمة المرور ضعيفة';
                break;
        }
        
        showAlert(errorMessage, 'danger');
    }
};

// Edit user
window.editUser = function(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    // Populate form
    document.getElementById('editUserId').value = user.id;
    document.getElementById('editUserName').value = user.name || '';
    document.getElementById('editUserEmail').value = user.email || '';
    document.getElementById('editUserRole').value = user.role || '';
    document.getElementById('editUserOffice').value = user.office || '';
    document.getElementById('editUserDepartment').value = user.department || '';
    document.getElementById('editUserStatus').value = user.status || 'active';
    document.getElementById('editUserSkills').value = (user.skills || []).join(', ');
    
    // Generate permissions checkboxes
    generatePermissionsCheckboxes('editUserPermissions', user.permissions || []);
    
    // Show modal
    const modal = document.getElementById('editUserModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
};

// Update user
window.updateUser = async function() {
    try {
        const userId = document.getElementById('editUserId').value;
        const name = document.getElementById('editUserName').value.trim();
        const email = document.getElementById('editUserEmail').value.trim();
        const role = document.getElementById('editUserRole').value;
        const office = document.getElementById('editUserOffice').value;
        const department = document.getElementById('editUserDepartment').value.trim();
        const status = document.getElementById('editUserStatus').value;
        const skillsText = document.getElementById('editUserSkills').value.trim();
        
        if (!name || !email || !role || !office) {
            showAlert('يرجى ملء جميع الحقول المطلوبة', 'warning');
            return;
        }
        
        // Get selected permissions
        const permissions = [];
        const checkboxes = document.querySelectorAll('#editUserPermissions input[type="checkbox"]:checked');
        checkboxes.forEach(checkbox => {
            permissions.push(checkbox.value);
        });
        
        // Parse skills
        const skills = skillsText ? skillsText.split(',').map(skill => skill.trim()).filter(skill => skill) : [];
        
        // Update user document
        const updateData = {
            name,
            email,
            role,
            office,
            department,
            status,
            skills,
            permissions,
            updatedAt: serverTimestamp()
        };
        
        await updateDoc(doc(window.db, 'users', userId), updateData);
        
        // Close modal and refresh
        closeModal('editUserModal');
        
        showAlert('تم تحديث المستخدم بنجاح', 'success');
        await loadUsers();
        await loadAdminStats();
        
    } catch (error) {
        console.error('Error updating user:', error);
        showAlert('حدث خطأ أثناء تحديث المستخدم', 'danger');
    }
};

// Delete user
window.deleteUser = function(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    if (confirm(`هل أنت متأكد من حذف المستخدم "${user.name}"؟`)) {
        deleteUserConfirmed(userId);
    }
};

// Delete user confirmed
async function deleteUserConfirmed(userId) {
    try {
        await deleteDoc(doc(window.db, 'users', userId));
        
        showAlert('تم حذف المستخدم بنجاح', 'success');
        await loadUsers();
        await loadAdminStats();
        
        // Remove from selected users if exists
        const index = selectedUsers.indexOf(userId);
        if (index > -1) {
            selectedUsers.splice(index, 1);
        }
        
    } catch (error) {
        console.error('Error deleting user:', error);
        showAlert('حدث خطأ أثناء حذف المستخدم', 'danger');
    }
}

// View user
window.viewUser = function(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    // Create view modal content
    const modalContent = `
        <div class="user-details">
            <div class="user-header">
                <div class="user-avatar large">${user.name ? user.name.charAt(0).toUpperCase() : 'U'}</div>
                <div>
                    <h3>${user.name || 'بدون اسم'}</h3>
                    <p>${user.email}</p>
                </div>
            </div>
            <div class="user-info-grid">
                <div class="info-item">
                    <label>الدور:</label>
                    <span class="user-role ${user.role}">${getRoleDisplayName(user.role)}</span>
                </div>
                <div class="info-item">
                    <label>المكتب:</label>
                    <span>${getOfficeDisplayName(user.office)}</span>
                </div>
                <div class="info-item">
                    <label>القسم:</label>
                    <span>${user.department || '-'}</span>
                </div>
                <div class="info-item">
                    <label>المنصب:</label>
                    <span>${user.position || '-'}</span>
                </div>
                <div class="info-item">
                    <label>الحالة:</label>
                    <span class="user-status ${user.status || 'active'}">${getStatusDisplayName(user.status)}</span>
                </div>
                <div class="info-item">
                    <label>تاريخ الإنشاء:</label>
                    <span>${formatDate(user.createdAt)}</span>
                </div>
            </div>
            ${user.skills && user.skills.length > 0 ? `
                <div class="user-skills">
                    <label>المهارات:</label>
                    <div class="skills-list">
                        ${user.skills.map(skill => `<span class="skill-tag">${skill}</span>`).join('')}
                    </div>
                </div>
            ` : ''}
            ${user.permissions && user.permissions.length > 0 ? `
                <div class="user-permissions">
                    <label>الصلاحيات:</label>
                    <div class="permissions-list">
                        ${user.permissions.map(permission => `
                            <span class="permission-tag">${availablePermissions[permission] || permission}</span>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
        </div>
    `;
    
    showCustomModal('تفاصيل المستخدم', modalContent);
};

// Load permissions matrix
function loadPermissionsMatrix() {
    const container = document.getElementById('permissionsMatrix');
    
    const roles = ['admin', 'manager', 'employee', 'team_leader'];
    const permissions = Object.keys(availablePermissions);
    
    let matrixHTML = `
        <table class="matrix-table">
            <thead>
                <tr>
                    <th>الصلاحية</th>
                    ${roles.map(role => `<th>${getRoleDisplayName(role)}</th>`).join('')}
                </tr>
            </thead>
            <tbody>
    `;
    
    permissions.forEach(permission => {
        matrixHTML += `
            <tr>
                <td>${availablePermissions[permission]}</td>
                ${roles.map(role => {
                    const hasPermission = permissionTemplates[role]?.permissions.includes(permission);
                    return `
                        <td class="permission-cell">
                            <input type="checkbox" class="permission-checkbox" 
                                   ${hasPermission ? 'checked' : ''} 
                                   data-role="${role}" data-permission="${permission}"
                                   onchange="updateRolePermission('${role}', '${permission}', this.checked)">
                        </td>
                    `;
                }).join('')}
            </tr>
        `;
    });
    
    matrixHTML += '</tbody></table>';
    container.innerHTML = matrixHTML;
}

// Update role permission
window.updateRolePermission = function(role, permission, granted) {
    if (granted) {
        if (!permissionTemplates[role].permissions.includes(permission)) {
            permissionTemplates[role].permissions.push(permission);
        }
    } else {
        const index = permissionTemplates[role].permissions.indexOf(permission);
        if (index > -1) {
            permissionTemplates[role].permissions.splice(index, 1);
        }
    }
    
    // This would typically save to database
    console.log(`Updated ${role} permissions:`, permissionTemplates[role].permissions);
};

// Load offices
function loadOffices() {
    const container = document.getElementById('officesGrid');
    
    const offices = [
        {
            id: 'qamishli',
            name: 'مكتب القامشلي',
            description: 'المقر الرئيسي',
            users: allUsers.filter(user => user.office === 'qamishli').length,
            projects: 0, // This would come from database
            status: 'active'
        },
        {
            id: 'damascus',
            name: 'فرع دمشق',
            description: 'المكتب الفرعي',
            users: allUsers.filter(user => user.office === 'damascus').length,
            projects: 0, // This would come from database
            status: 'active'
        }
    ];
    
    container.innerHTML = offices.map(office => `
        <div class="office-card">
            <div class="office-header">
                <div class="office-info">
                    <h3>${office.name}</h3>
                    <p>${office.description}</p>
                </div>
                <span class="user-status ${office.status}">${getStatusDisplayName(office.status)}</span>
            </div>
            <div class="office-stats">
                <div class="office-stat">
                    <h4>${office.users}</h4>
                    <p>مستخدم</p>
                </div>
                <div class="office-stat">
                    <h4>${office.projects}</h4>
                    <p>مشروع</p>
                </div>
                <div class="office-stat">
                    <h4>100%</h4>
                    <p>نشاط</p>
                </div>
            </div>
            <div class="office-actions">
                <button class="btn btn-primary" onclick="manageOffice('${office.id}')">
                    <i class="fas fa-cog"></i>
                    إدارة
                </button>
                <button class="btn btn-success" onclick="viewOfficeUsers('${office.id}')">
                    <i class="fas fa-users"></i>
                    المستخدمين
                </button>
            </div>
        </div>
    `).join('');
}

// Show bulk actions modal
window.showBulkActionsModal = function() {
    if (selectedUsers.length === 0) {
        showAlert('يرجى تحديد المستخدمين أولاً', 'warning');
        return;
    }
    
    document.getElementById('selectedCount').textContent = selectedUsers.length;
    
    const modal = document.getElementById('bulkActionsModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
};

// Bulk change status
window.bulkChangeStatus = async function(status) {
    if (selectedUsers.length === 0) return;
    
    if (!confirm(`هل أنت متأكد من تغيير حالة ${selectedUsers.length} مستخدم؟`)) {
        return;
    }
    
    try {
        const promises = selectedUsers.map(userId => 
            updateDoc(doc(window.db, 'users', userId), {
                status: status,
                updatedAt: serverTimestamp()
            })
        );
        
        await Promise.all(promises);
        
        showAlert(`تم تحديث حالة ${selectedUsers.length} مستخدم بنجاح`, 'success');
        
        selectedUsers = [];
        await loadUsers();
        closeModal('bulkActionsModal');
        
    } catch (error) {
        console.error('Error updating users status:', error);
        showAlert('حدث خطأ أثناء تحديث حالة المستخدمين', 'danger');
    }
};

// Close modal
window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
};

// Utility functions
function getRoleDisplayName(role) {
    const roleNames = {
        'admin': 'مدير عام',
        'general_manager': 'مدير عام',
        'manager': 'مدير تنفيذي',
        'employee': 'موظف',
        'team_leader': 'قائد فريق'
    };
    return roleNames[role] || role;
}

function getOfficeDisplayName(office) {
    const officeNames = {
        'qamishli': 'القامشلي',
        'damascus': 'دمشق',
        'general': 'الإدارة العامة'
    };
    return officeNames[office] || office;
}

function getStatusDisplayName(status) {
    const statusNames = {
        'active': 'نشط',
        'inactive': 'غير نشط',
        'suspended': 'معلق'
    };
    return statusNames[status] || 'نشط';
}

function getActivityClass(lastActivity) {
    if (!lastActivity) return 'old';
    
    const activityDate = lastActivity.toDate();
    const now = new Date();
    const daysDiff = (now - activityDate) / (1000 * 60 * 60 * 24);
    
    if (daysDiff <= 1) return 'recent';
    if (daysDiff <= 7) return '';
    return 'old';
}

function formatDate(timestamp) {
    if (!timestamp) return '-';
    const date = timestamp.toDate();
    return date.toLocaleDateString('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatLastActivity(timestamp) {
    if (!timestamp) return 'لم يسجل دخول';
    
    const date = timestamp.toDate();
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'اليوم';
    if (diffDays === 1) return 'أمس';
    if (diffDays < 7) return `منذ ${diffDays} أيام`;
    if (diffDays < 30) return `منذ ${Math.floor(diffDays / 7)} أسابيع`;
    return `منذ ${Math.floor(diffDays / 30)} شهور`;
}

function showLoadingState() {
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = '<tr><td colspan="10" class="loading-state"><div class="spinner"></div></td></tr>';
}

function hideLoadingState() {
    // Loading state will be replaced by actual data
}

function showAlert(message, type = 'info') {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        max-width: 400px;
        animation: slideInRight 0.3s ease-out;
    `;
    alertDiv.innerHTML = `
        <i class="fas fa-${getAlertIcon(type)}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(alertDiv);
    
    setTimeout(() => {
        alertDiv.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.parentNode.removeChild(alertDiv);
            }
        }, 300);
    }, 5000);
}

function getAlertIcon(type) {
    const icons = {
        success: 'check-circle',
        warning: 'exclamation-triangle',
        danger: 'exclamation-circle',
        info: 'info-circle'
    };
    return icons[type] || 'info-circle';
}

function showCustomModal(title, content) {
    // Create custom modal
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.display = 'block';
    
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="close" onclick="this.closest('.modal').remove(); document.body.style.overflow = 'auto';">&times;</button>
            </div>
            <div class="modal-body">
                ${content}
            </div>
            <div class="modal-footer">
                <button class="btn" onclick="this.closest('.modal').remove(); document.body.style.overflow = 'auto';">إغلاق</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    
    // Close on background click
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.remove();
            document.body.style.overflow = 'auto';
        }
    });
}

// Placeholder functions for future implementation
window.showBulkImportModal = function() {
    showAlert('سيتم إضافة ميزة الاستيراد الجماعي قريباً', 'info');
};

window.exportUsers = function() {
    showAlert('سيتم إضافة ميزة التصدير قريباً', 'info');
};

window.showPermissionTemplateModal = function() {
    const modal = document.getElementById('permissionTemplateModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    loadPermissionTemplates();
};

function loadPermissionTemplates() {
    const container = document.getElementById('templatesGrid');
    
    container.innerHTML = Object.entries(permissionTemplates).map(([key, template]) => `
        <div class="template-card" onclick="selectTemplate('${key}')">
            <div class="template-icon">
                <i class="fas fa-${template.icon}"></i>
            </div>
            <h4>${template.name}</h4>
            <p>${template.description}</p>
            <div class="template-permissions">
                ${template.permissions.length} صلاحية
            </div>
        </div>
    `).join('');
}

window.selectTemplate = function(templateKey) {
    console.log('Selected template:', templateKey);
    showAlert(`تم اختيار قالب ${permissionTemplates[templateKey].name}`, 'info');
};

window.createCustomTemplate = function() {
    showAlert('سيتم إضافة ميزة إنشاء القوالب المخصصة قريباً', 'info');
};

window.showAddOfficeModal = function() {
    showAlert('سيتم إضافة ميزة إضافة المكاتب قريباً', 'info');
};

window.manageOffice = function(officeId) {
    showAlert(`إدارة مكتب ${getOfficeDisplayName(officeId)}`, 'info');
};

window.viewOfficeUsers = function(officeId) {
    document.getElementById('officeFilter').value = officeId;
    filterUsers();
    showAlert(`تم تصفية المستخدمين لمكتب ${getOfficeDisplayName(officeId)}`, 'info');
};

window.resetPassword = async function() {
    const email = document.getElementById('editUserEmail').value;
    
    if (!email) {
        showAlert('البريد الإلكتروني مطلوب', 'warning');
        return;
    }
    
    if (confirm('هل أنت متأكد من إرسال رابط إعادة تعيين كلمة المرور؟')) {
        try {
            await sendPasswordResetEmail(window.auth, email);
            showAlert('تم إرسال رابط إعادة تعيين كلمة المرور', 'success');
        } catch (error) {
            console.error('Error sending password reset:', error);
            showAlert('حدث خطأ أثناء إرسال رابط إعادة التعيين', 'danger');
        }
    }
};

window.bulkChangeOffice = function() {
    showAlert('سيتم إضافة ميزة النقل الجماعي قريباً', 'info');
};

window.bulkDeleteUsers = function() {
    if (selectedUsers.length === 0) return;
    
    if (confirm(`هل أنت متأكد من حذف ${selectedUsers.length} مستخدم؟ هذا الإجراء لا يمكن التراجع عنه.`)) {
        showAlert('سيتم إضافة ميزة الحذف الجماعي قريباً', 'info');
    }
};