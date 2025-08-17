// Firebase modules
import { 
    collection, 
    getDocs, 
    query, 
    where, 
    orderBy,
    limit,
    onSnapshot,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import { 
    onAuthStateChanged,
    signOut 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Global variables
let currentUser = null;
let userData = null;
let currentSection = 'dashboard';
let projectsChart = null;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    initializeDashboard();
});

// Initialize dashboard
function initializeDashboard() {
    // Check authentication
    onAuthStateChanged(window.auth, (user) => {
        if (user) {
            currentUser = user;
            loadUserData();
        } else {
            // Redirect to login
            window.location.href = 'login.html';
        }
    });

    // Load user data from session
    const sessionData = sessionStorage.getItem('userData');
    if (sessionData) {
        userData = JSON.parse(sessionData);
        updateUserProfile();
        updateUIBasedOnRole();
    }

    // Setup event listeners
    setupEventListeners();
    
    // Load initial data
    loadDashboardData();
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
            updateUserProfile();
            updateUIBasedOnRole();
        }
    } catch (error) {
        console.error('Error loading user data:', error);
    }
}

// Update user profile in UI
function updateUserProfile() {
    if (!userData) return;
    
    document.getElementById('userName').textContent = userData.name || 'مستخدم';
    document.getElementById('userRole').textContent = getRoleDisplayName(userData.role);
    document.getElementById('userOffice').textContent = getOfficeDisplayName(userData.office);
}

// Get role display name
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

// Get office display name
function getOfficeDisplayName(office) {
    const officeNames = {
        'qamishli': 'القامشلي',
        'damascus': 'دمشق',
        'general': 'الإدارة العامة'
    };
    return officeNames[office] || office;
}

// Update UI based on user role
function updateUIBasedOnRole() {
    if (!userData) return;
    
    const adminElements = document.querySelectorAll('.admin-only');
    
    if (userData.role === 'admin' || userData.role === 'general_manager') {
        adminElements.forEach(el => el.style.display = 'block');
    } else {
        adminElements.forEach(el => el.style.display = 'none');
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
    const addProjectForm = document.getElementById('addProjectForm');
    if (addProjectForm) {
        addProjectForm.addEventListener('submit', function(e) {
            e.preventDefault();
            addProject();
        });
    }
}

// Load dashboard data
async function loadDashboardData() {
    try {
        // Show loading state
        showLoadingState();
        
        // Load statistics
        await loadStatistics();
        
        // Load recent activity
        await loadRecentActivity();
        
        // Load pending tasks
        await loadPendingTasks();
        
        // Load attendance status
        await loadAttendanceStatus();
        
        // Setup real-time listeners
        setupRealtimeListeners();
        
        // Hide loading state
        hideLoadingState();
        
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        hideLoadingState();
    }
}

// Load statistics
async function loadStatistics() {
    try {
        const office = getUserOfficeFilter();
        
        // Load projects count
        const projectsQuery = office 
            ? query(collection(window.db, 'projects'), where('office', '==', office))
            : collection(window.db, 'projects');
        const projectsSnapshot = await getDocs(projectsQuery);
        
        // Load active tasks count
        const tasksQuery = office
            ? query(
                collection(window.db, 'tasks'), 
                where('office', '==', office),
                where('status', 'in', ['pending', 'in_progress'])
              )
            : query(
                collection(window.db, 'tasks'),
                where('status', 'in', ['pending', 'in_progress'])
              );
        const tasksSnapshot = await getDocs(tasksQuery);
        
        // Load employees count
        const employeesQuery = office
            ? query(collection(window.db, 'users'), where('office', '==', office))
            : collection(window.db, 'users');
        const employeesSnapshot = await getDocs(employeesQuery);
        
        // Load today's attendance
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const attendanceQuery = office
            ? query(
                collection(window.db, 'attendance'),
                where('office', '==', office),
                where('date', '>=', today)
              )
            : query(
                collection(window.db, 'attendance'),
                where('date', '>=', today)
              );
        const attendanceSnapshot = await getDocs(attendanceQuery);
        
        // Update UI with animation
        animateStatNumber('totalProjects', projectsSnapshot.size);
        animateStatNumber('totalTasks', tasksSnapshot.size);
        animateStatNumber('totalEmployees', employeesSnapshot.size);
        animateStatNumber('todayAttendance', attendanceSnapshot.size);
        
        // Update header stats
        animateStatNumber('headerProjects', projectsSnapshot.size);
        animateStatNumber('headerTasks', tasksSnapshot.size);
        
        // Create projects chart
        createProjectsChart(projectsSnapshot.docs);
        
    } catch (error) {
        console.error('Error loading statistics:', error);
    }
}

// Get user office filter
function getUserOfficeFilter() {
    if (!userData) return null;
    
    // Admin can see all offices
    if (userData.role === 'admin' || userData.role === 'general_manager') {
        return null;
    }
    
    return userData.office;
}

// Animate stat numbers
function animateStatNumber(elementId, targetNumber) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const startNumber = 0;
    const duration = 1500;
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

// Create projects chart
function createProjectsChart(projects) {
    const ctx = document.getElementById('projectsChart');
    if (!ctx) return;
    
    // Destroy existing chart
    if (projectsChart) {
        projectsChart.destroy();
    }
    
    // Process data
    const statusCounts = {
        'active': 0,
        'completed': 0,
        'paused': 0,
        'cancelled': 0
    };
    
    projects.forEach(doc => {
        const project = doc.data();
        statusCounts[project.status] = (statusCounts[project.status] || 0) + 1;
    });
    
    // Create chart
    projectsChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['نشط', 'مكتمل', 'متوقف', 'ملغى'],
            datasets: [{
                data: [
                    statusCounts.active,
                    statusCounts.completed,
                    statusCounts.paused,
                    statusCounts.cancelled
                ],
                backgroundColor: [
                    '#3498db',
                    '#27ae60',
                    '#f39c12',
                    '#e74c3c'
                ],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        font: {
                            family: 'Cairo',
                            size: 12
                        },
                        padding: 20
                    }
                }
            }
        }
    });
}

// Load recent activity
async function loadRecentActivity() {
    try {
        const office = getUserOfficeFilter();
        
        // Load recent projects
        const recentProjectsQuery = office
            ? query(
                collection(window.db, 'projects'),
                where('office', '==', office),
                orderBy('updatedAt', 'desc'),
                limit(3)
              )
            : query(
                collection(window.db, 'projects'),
                orderBy('updatedAt', 'desc'),
                limit(3)
              );
        
        const recentProjectsSnapshot = await getDocs(recentProjectsQuery);
        
        // Load recent tasks
        const recentTasksQuery = office
            ? query(
                collection(window.db, 'tasks'),
                where('office', '==', office),
                orderBy('updatedAt', 'desc'),
                limit(3)
              )
            : query(
                collection(window.db, 'tasks'),
                orderBy('updatedAt', 'desc'),
                limit(3)
              );
        
        const recentTasksSnapshot = await getDocs(recentTasksQuery);
        
        // Combine and sort activities
        const activities = [];
        
        recentProjectsSnapshot.docs.forEach(doc => {
            const project = doc.data();
            activities.push({
                type: 'project',
                title: `تم تحديث المشروع: ${project.name}`,
                description: project.description || '',
                time: project.updatedAt,
                icon: 'project-diagram'
            });
        });
        
        recentTasksSnapshot.docs.forEach(doc => {
            const task = doc.data();
            activities.push({
                type: 'task',
                title: `تم تحديث المهمة: ${task.title}`,
                description: task.description || '',
                time: task.updatedAt,
                icon: 'tasks'
            });
        });
        
        // Sort by time
        activities.sort((a, b) => {
            const timeA = a.time?.toDate() || new Date(0);
            const timeB = b.time?.toDate() || new Date(0);
            return timeB - timeA;
        });
        
        // Display activities
        displayRecentActivity(activities.slice(0, 5));
        
    } catch (error) {
        console.error('Error loading recent activity:', error);
    }
}

// Display recent activity
function displayRecentActivity(activities) {
    const container = document.getElementById('recentActivity');
    if (!container) return;
    
    if (activities.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد أنشطة حديثة</p>';
        return;
    }
    
    container.innerHTML = activities.map(activity => `
        <div class="activity-item">
            <div class="activity-icon ${activity.type}">
                <i class="fas fa-${activity.icon}"></i>
            </div>
            <div class="activity-content">
                <h4>${activity.title}</h4>
                <p>${activity.description}</p>
            </div>
            <div class="activity-time">
                ${formatTimeAgo(activity.time)}
            </div>
        </div>
    `).join('');
}

// Load pending tasks
async function loadPendingTasks() {
    try {
        const office = getUserOfficeFilter();
        
        const pendingTasksQuery = office
            ? query(
                collection(window.db, 'tasks'),
                where('office', '==', office),
                where('status', '==', 'pending'),
                orderBy('priority', 'desc'),
                orderBy('dueDate', 'asc'),
                limit(5)
              )
            : query(
                collection(window.db, 'tasks'),
                where('status', '==', 'pending'),
                orderBy('priority', 'desc'),
                orderBy('dueDate', 'asc'),
                limit(5)
              );
        
        const pendingTasksSnapshot = await getDocs(pendingTasksQuery);
        
        displayPendingTasks(pendingTasksSnapshot.docs);
        
    } catch (error) {
        console.error('Error loading pending tasks:', error);
    }
}

// Display pending tasks
function displayPendingTasks(tasks) {
    const container = document.getElementById('pendingTasks');
    if (!container) return;
    
    if (tasks.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد مهام معلقة</p>';
        return;
    }
    
    container.innerHTML = tasks.map(doc => {
        const task = doc.data();
        const dueDate = task.dueDate?.toDate();
        const isOverdue = dueDate && dueDate < new Date();
        
        return `
            <div class="task-item">
                <div class="task-priority ${task.priority || 'medium'}"></div>
                <div class="task-content">
                    <h4>${task.title}</h4>
                    <p>${task.description || 'لا يوجد وصف'}</p>
                </div>
                <div class="task-due ${isOverdue ? 'overdue' : ''}">
                    ${formatDate(dueDate)}
                </div>
            </div>
        `;
    }).join('');
}

// Load attendance status
async function loadAttendanceStatus() {
    try {
        const office = getUserOfficeFilter();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // Load today's attendance
        const attendanceQuery = office
            ? query(
                collection(window.db, 'attendance'),
                where('office', '==', office),
                where('date', '>=', today)
              )
            : query(
                collection(window.db, 'attendance'),
                where('date', '>=', today)
              );
        
        const attendanceSnapshot = await getDocs(attendanceQuery);
        
        // Load total employees
        const employeesQuery = office
            ? query(collection(window.db, 'users'), where('office', '==', office))
            : collection(window.db, 'users');
        const employeesSnapshot = await getDocs(employeesQuery);
        
        const presentCount = attendanceSnapshot.size;
        const totalCount = employeesSnapshot.size;
        const absentCount = totalCount - presentCount;
        const attendanceRate = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;
        
        displayAttendanceStatus(presentCount, absentCount, attendanceRate);
        
    } catch (error) {
        console.error('Error loading attendance status:', error);
    }
}

// Display attendance status
function displayAttendanceStatus(present, absent, rate) {
    const container = document.getElementById('attendanceStatus');
    if (!container) return;
    
    container.innerHTML = `
        <div class="attendance-item">
            <h4>${present}</h4>
            <p>حاضر</p>
        </div>
        <div class="attendance-item">
            <h4>${absent}</h4>
            <p>غائب</p>
        </div>
        <div class="attendance-item" style="grid-column: 1 / -1;">
            <h4>${rate}%</h4>
            <p>معدل الحضور</p>
        </div>
    `;
}

// Setup real-time listeners
function setupRealtimeListeners() {
    const office = getUserOfficeFilter();
    
    // Listen for project changes
    const projectsRef = office
        ? query(collection(window.db, 'projects'), where('office', '==', office))
        : collection(window.db, 'projects');
    
    onSnapshot(projectsRef, (snapshot) => {
        loadStatistics();
        loadRecentActivity();
    });
    
    // Listen for task changes
    const tasksRef = office
        ? query(collection(window.db, 'tasks'), where('office', '==', office))
        : collection(window.db, 'tasks');
    
    onSnapshot(tasksRef, (snapshot) => {
        loadStatistics();
        loadPendingTasks();
        loadRecentActivity();
    });
}

// Show section
window.showSection = function(sectionName) {
    // Hide all sections
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => {
        section.classList.remove('active');
    });
    
    // Show selected section
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Update menu
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.classList.remove('active');
    });
    
    const activeMenuItem = document.querySelector(`[onclick="showSection('${sectionName}')"]`);
    if (activeMenuItem) {
        activeMenuItem.closest('.menu-item').classList.add('active');
    }
    
    // Update page title
    const titles = {
        'dashboard': 'لوحة التحكم',
        'projects': 'إدارة المشاريع',
        'tasks': 'المهام',
        'employees': 'الموظفين',
        'attendance': 'تسجيل الدوام',
        'files': 'إدارة الملفات',
        'reports': 'التقارير',
        'permissions': 'إدارة الصلاحيات'
    };
    
    document.getElementById('pageTitle').textContent = titles[sectionName] || sectionName;
    currentSection = sectionName;
    
    // Load section-specific data
    loadSectionData(sectionName);
};

// Load section-specific data
function loadSectionData(sectionName) {
    switch (sectionName) {
        case 'projects':
            loadProjects();
            break;
        case 'tasks':
            loadKanbanTasks();
            break;
        case 'employees':
            loadEmployees();
            break;
        case 'attendance':
            loadAttendanceData();
            break;
        case 'files':
            loadFiles();
            break;
        case 'reports':
            loadReports();
            break;
        case 'permissions':
            loadPermissions();
            break;
    }
}

// Load projects
async function loadProjects() {
    try {
        const office = getUserOfficeFilter();
        
        const projectsQuery = office
            ? query(collection(window.db, 'projects'), where('office', '==', office))
            : collection(window.db, 'projects');
        
        const projectsSnapshot = await getDocs(projectsQuery);
        
        displayProjects(projectsSnapshot.docs);
        
    } catch (error) {
        console.error('Error loading projects:', error);
    }
}

// Display projects
function displayProjects(projects) {
    const container = document.getElementById('projectsGrid');
    if (!container) return;
    
    if (projects.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد مشاريع</p>';
        return;
    }
    
    container.innerHTML = projects.map(doc => {
        const project = doc.data();
        const progress = project.progress || 0;
        
        return `
            <div class="project-card" onclick="openProjectDetails('${doc.id}')">
                <div class="project-header">
                    <h3>${project.name}</h3>
                    <p>${project.description || 'لا يوجد وصف'}</p>
                </div>
                <div class="project-body">
                    <div class="project-progress">
                        <div class="progress-label">
                            <span>التقدم</span>
                            <span>${progress}%</span>
                        </div>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progress}%"></div>
                        </div>
                    </div>
                    <div class="project-meta">
                        <span>${formatDate(project.startDate?.toDate())}</span>
                        <span class="project-status status-${project.status}">
                            ${getStatusText(project.status)}
                        </span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Load Kanban tasks
async function loadKanbanTasks() {
    try {
        const office = getUserOfficeFilter();
        
        const tasksQuery = office
            ? query(collection(window.db, 'tasks'), where('office', '==', office))
            : collection(window.db, 'tasks');
        
        const tasksSnapshot = await getDocs(tasksQuery);
        
        displayKanbanTasks(tasksSnapshot.docs);
        
    } catch (error) {
        console.error('Error loading kanban tasks:', error);
    }
}

// Display Kanban tasks
function displayKanbanTasks(tasks) {
    const columns = {
        'pending': document.getElementById('pendingTasks'),
        'in_progress': document.getElementById('inProgressTasks'),
        'completed': document.getElementById('completedTasks')
    };
    
    const counts = {
        'pending': 0,
        'in_progress': 0,
        'completed': 0
    };
    
    // Clear columns
    Object.values(columns).forEach(column => {
        if (column) column.innerHTML = '';
    });
    
    // Group tasks by status
    const tasksByStatus = {
        'pending': [],
        'in_progress': [],
        'completed': []
    };
    
    tasks.forEach(doc => {
        const task = doc.data();
        const status = task.status || 'pending';
        if (tasksByStatus[status]) {
            tasksByStatus[status].push({id: doc.id, ...task});
            counts[status]++;
        }
    });
    
    // Display tasks in each column
    Object.keys(tasksByStatus).forEach(status => {
        const column = columns[status];
        if (!column) return;
        
        const statusTasks = tasksByStatus[status];
        
        if (statusTasks.length === 0) {
            column.innerHTML = '<p class="no-data">لا توجد مهام</p>';
            return;
        }
        
        column.innerHTML = statusTasks.map(task => `
            <div class="kanban-task" draggable="true" data-task-id="${task.id}">
                <h4>${task.title}</h4>
                <p>${task.description || 'لا يوجد وصف'}</p>
                <div class="task-meta">
                    <span class="task-priority ${task.priority || 'medium'}">${getPriorityText(task.priority)}</span>
                    <span>${formatDate(task.dueDate?.toDate())}</span>
                </div>
            </div>
        `).join('');
    });
    
    // Update counts
    document.getElementById('pendingCount').textContent = counts.pending;
    document.getElementById('inProgressCount').textContent = counts.in_progress;
    document.getElementById('completedCount').textContent = counts.completed;
}

// Toggle sidebar
window.toggleSidebar = function() {
    const sidebar = document.getElementById('sidebar');
    const isMobile = window.innerWidth <= 768;
    
    if (isMobile) {
        sidebar.classList.toggle('active');
    } else {
        sidebar.classList.toggle('collapsed');
    }
};

// Show modal
window.showAddProjectModal = function() {
    const modal = document.getElementById('addProjectModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
};

// Close modal
window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
};

// Add project
window.addProject = async function() {
    try {
        const name = document.getElementById('projectName').value.trim();
        const description = document.getElementById('projectDescription').value.trim();
        const startDate = document.getElementById('projectStartDate').value;
        const endDate = document.getElementById('projectEndDate').value;
        const budget = parseFloat(document.getElementById('projectBudget').value) || 0;
        
        if (!name || !startDate || !endDate) {
            alert('يرجى ملء جميع الحقول المطلوبة');
            return;
        }
        
        const projectData = {
            name,
            description,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            budget,
            progress: 0,
            status: 'active',
            office: userData.office,
            ownerId: currentUser.uid,
            teamMembers: [currentUser.uid],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };
        
        await addDoc(collection(window.db, 'projects'), projectData);
        
        // Close modal and refresh
        closeModal('addProjectModal');
        document.getElementById('addProjectForm').reset();
        
        // Show success message
        showAlert('تم إضافة المشروع بنجاح', 'success');
        
        // Refresh projects if on projects section
        if (currentSection === 'projects') {
            loadProjects();
        }
        
    } catch (error) {
        console.error('Error adding project:', error);
        showAlert('حدث خطأ أثناء إضافة المشروع', 'danger');
    }
};

// Logout
window.logout = async function() {
    if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
        try {
            await signOut(window.auth);
            sessionStorage.clear();
            window.location.href = 'index.html';
        } catch (error) {
            console.error('Error signing out:', error);
            showAlert('حدث خطأ أثناء تسجيل الخروج', 'danger');
        }
    }
};

// Utility functions
function formatDate(date) {
    if (!date) return '-';
    return date.toLocaleDateString('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatTimeAgo(timestamp) {
    if (!timestamp) return '-';
    
    const date = timestamp.toDate();
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'الآن';
    if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
    if (diffHours < 24) return `منذ ${diffHours} ساعة`;
    if (diffDays < 7) return `منذ ${diffDays} يوم`;
    
    return formatDate(date);
}

function getStatusText(status) {
    const statusTexts = {
        'active': 'نشط',
        'completed': 'مكتمل',
        'paused': 'متوقف',
        'cancelled': 'ملغى'
    };
    return statusTexts[status] || status;
}

function getPriorityText(priority) {
    const priorityTexts = {
        'high': 'عالية',
        'medium': 'متوسطة',
        'low': 'منخفضة'
    };
    return priorityTexts[priority] || 'متوسطة';
}

function showLoadingState() {
    // Add loading states to various elements
    const statCards = document.querySelectorAll('.stat-card h3');
    statCards.forEach(card => {
        card.innerHTML = '<div class="loading-skeleton" style="height: 30px; width: 60px;"></div>';
    });
}

function hideLoadingState() {
    // Loading states will be replaced by actual data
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

// Placeholder functions for future implementation
function loadEmployees() {
    console.log('Loading employees...');
}

function loadAttendanceData() {
    console.log('Loading attendance data...');
}

function loadFiles() {
    console.log('Loading files...');
}

function loadReports() {
    console.log('Loading reports...');
}

function loadPermissions() {
    console.log('Loading permissions...');
}

window.showAddTaskModal = function() {
    console.log('Show add task modal...');
};

window.filterProjects = function() {
    console.log('Filter projects...');
};

window.searchProjects = function() {
    console.log('Search projects...');
};

window.showNotifications = function() {
    console.log('Show notifications...');
};

window.refreshProjectsChart = function() {
    loadStatistics();
};

window.refreshAttendanceStatus = function() {
    loadAttendanceStatus();
};

window.openProjectDetails = function(projectId) {
    console.log('Open project details:', projectId);
};