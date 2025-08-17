// Firebase modules
import { 
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

import { 
    collection, 
    getDocs, 
    query, 
    where,
    addDoc,
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Global variables
let selectedOffice = null;
let currentUser = null;

// Demo users for quick login
const demoUsers = {
    admin: {
        email: 'admin@zela.com',
        password: 'admin123',
        role: 'admin',
        office: 'general',
        name: 'مدير عام'
    },
    manager: {
        email: 'manager@zela.com', 
        password: 'manager123',
        role: 'manager',
        office: 'qamishli',
        name: 'مدير تنفيذي - القامشلي'
    },
    employee: {
        email: 'employee@zela.com',
        password: 'employee123', 
        role: 'employee',
        office: 'damascus',
        name: 'موظف - دمشق'
    }
};

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeLoginPage();
});

// Initialize login page
function initializeLoginPage() {
    // Get selected office from session storage
    selectedOffice = sessionStorage.getItem('selectedOffice') || 'qamishli';
    
    // Update UI based on selected office
    updateOfficeInfo();
    
    // Load office statistics
    loadOfficeStatistics();
    
    // Set up form handlers
    setupFormHandlers();
    
    // Check if user is already logged in
    onAuthStateChanged(window.auth, (user) => {
        if (user) {
            currentUser = user;
            // Redirect to dashboard
            window.location.href = 'dashboard.html';
        }
    });
}

// Update office information in UI
function updateOfficeInfo() {
    const officeTitle = document.getElementById('office-title');
    const officeSubtitle = document.getElementById('office-subtitle');
    const officeIcon = document.querySelector('.office-icon');
    
    if (selectedOffice === 'qamishli') {
        officeTitle.textContent = 'مكتب القامشلي';
        officeSubtitle.textContent = 'المقر الرئيسي';
        officeIcon.className = 'fas fa-city office-icon';
    } else if (selectedOffice === 'damascus') {
        officeTitle.textContent = 'فرع دمشق';
        officeSubtitle.textContent = 'المكتب الفرعي';
        officeIcon.className = 'fas fa-building office-icon';
    }
}

// Load office statistics
async function loadOfficeStatistics() {
    try {
        // Load projects count
        const projectsQuery = query(
            collection(window.db, 'projects'),
            where('office', '==', selectedOffice),
            where('status', '==', 'active')
        );
        const projectsSnapshot = await getDocs(projectsQuery);
        
        // Load employees count
        const employeesQuery = query(
            collection(window.db, 'users'),
            where('office', '==', selectedOffice)
        );
        const employeesSnapshot = await getDocs(employeesQuery);
        
        // Load tasks count
        const tasksQuery = query(
            collection(window.db, 'tasks'),
            where('office', '==', selectedOffice),
            where('status', 'in', ['pending', 'in_progress'])
        );
        const tasksSnapshot = await getDocs(tasksQuery);
        
        // Load today's attendance
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const attendanceQuery = query(
            collection(window.db, 'attendance'),
            where('office', '==', selectedOffice),
            where('date', '>=', today)
        );
        const attendanceSnapshot = await getDocs(attendanceQuery);
        
        // Update UI with animation
        animateStatNumber('office-projects', projectsSnapshot.size);
        animateStatNumber('office-employees', employeesSnapshot.size);
        animateStatNumber('office-tasks', tasksSnapshot.size);
        animateStatNumber('office-attendance', attendanceSnapshot.size);
        
    } catch (error) {
        console.error('Error loading office statistics:', error);
        // Set default values on error
        document.getElementById('office-projects').textContent = '0';
        document.getElementById('office-employees').textContent = '0';
        document.getElementById('office-tasks').textContent = '0';
        document.getElementById('office-attendance').textContent = '0';
    }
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

// Setup form handlers
function setupFormHandlers() {
    const loginForm = document.getElementById('loginForm');
    loginForm.addEventListener('submit', handleLogin);
}

// Handle login form submission
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const remember = document.getElementById('remember').checked;
    
    if (!email || !password) {
        showAlert('يرجى إدخال البريد الإلكتروني وكلمة المرور', 'warning');
        return;
    }
    
    // Show loading state
    setLoginButtonLoading(true);
    
    try {
        // Sign in with Firebase Auth
        const userCredential = await signInWithEmailAndPassword(window.auth, email, password);
        const user = userCredential.user;
        
        // Get user data from Firestore
        const userQuery = query(
            collection(window.db, 'users'),
            where('email', '==', email)
        );
        const userSnapshot = await getDocs(userQuery);
        
        if (userSnapshot.empty) {
            throw new Error('بيانات المستخدم غير موجودة');
        }
        
        const userData = userSnapshot.docs[0].data();
        
        // Check office permissions
        if (userData.role !== 'admin' && userData.role !== 'general_manager') {
            if (userData.office !== selectedOffice) {
                await window.auth.signOut();
                throw new Error('ليس لديك صلاحية للوصول إلى هذا المكتب');
            }
        }
        
        // Store user session data
        sessionStorage.setItem('userData', JSON.stringify({
            uid: user.uid,
            email: user.email,
            role: userData.role,
            office: userData.office,
            name: userData.name
        }));
        
        if (remember) {
            localStorage.setItem('rememberLogin', 'true');
        }
        
        // Log attendance
        await logAttendance(user.uid, userData);
        
        showAlert('تم تسجيل الدخول بنجاح', 'success');
        
        // Redirect after short delay
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1500);
        
    } catch (error) {
        console.error('Login error:', error);
        let errorMessage = 'حدث خطأ أثناء تسجيل الدخول';
        
        switch (error.code) {
            case 'auth/user-not-found':
                errorMessage = 'البريد الإلكتروني غير مسجل';
                break;
            case 'auth/wrong-password':
                errorMessage = 'كلمة المرور غير صحيحة';
                break;
            case 'auth/invalid-email':
                errorMessage = 'البريد الإلكتروني غير صالح';
                break;
            case 'auth/too-many-requests':
                errorMessage = 'تم تجاوز عدد المحاولات المسموح. حاول لاحقاً';
                break;
            default:
                errorMessage = error.message || errorMessage;
        }
        
        showAlert(errorMessage, 'danger');
    } finally {
        setLoginButtonLoading(false);
    }
}

// Log user attendance
async function logAttendance(userId, userData) {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // Check if already logged today
        const attendanceQuery = query(
            collection(window.db, 'attendance'),
            where('userId', '==', userId),
            where('date', '>=', today)
        );
        const attendanceSnapshot = await getDocs(attendanceQuery);
        
        if (attendanceSnapshot.empty) {
            // Log new attendance
            await addDoc(collection(window.db, 'attendance'), {
                userId: userId,
                userName: userData.name,
                office: userData.office,
                date: serverTimestamp(),
                checkIn: serverTimestamp(),
                status: 'present',
                createdAt: serverTimestamp()
            });
        }
    } catch (error) {
        console.error('Error logging attendance:', error);
    }
}

// Quick login function
window.quickLogin = async function(userType) {
    const user = demoUsers[userType];
    if (!user) return;
    
    // Fill form with demo data
    document.getElementById('email').value = user.email;
    document.getElementById('password').value = user.password;
    
    // Show loading
    setLoginButtonLoading(true);
    
    try {
        // Create/update user in Firestore if needed
        await ensureDemoUserExists(user);
        
        // Attempt login
        const userCredential = await signInWithEmailAndPassword(window.auth, user.email, user.password);
        
        // Store session data
        sessionStorage.setItem('userData', JSON.stringify({
            uid: userCredential.user.uid,
            email: user.email,
            role: user.role,
            office: user.office,
            name: user.name
        }));
        
        showAlert(`تم تسجيل الدخول كـ ${user.name}`, 'success');
        
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1500);
        
    } catch (error) {
        console.error('Quick login error:', error);
        showAlert('حدث خطأ أثناء الدخول السريع', 'danger');
    } finally {
        setLoginButtonLoading(false);
    }
};

// Ensure demo user exists in Firestore
async function ensureDemoUserExists(user) {
    try {
        const userQuery = query(
            collection(window.db, 'users'),
            where('email', '==', user.email)
        );
        const userSnapshot = await getDocs(userQuery);
        
        if (userSnapshot.empty) {
            // Create user document
            await addDoc(collection(window.db, 'users'), {
                name: user.name,
                email: user.email,
                role: user.role,
                office: user.office,
                department: user.role === 'admin' ? 'إدارة' : 'تطوير',
                skills: ['إدارة المشاريع'],
                workload: 75,
                avatar: '',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
        }
    } catch (error) {
        console.error('Error ensuring demo user exists:', error);
    }
}

// Set login button loading state
function setLoginButtonLoading(loading) {
    const loginBtn = document.getElementById('loginBtn');
    const btnText = loginBtn.querySelector('span');
    const btnLoading = loginBtn.querySelector('.btn-loading');
    
    if (loading) {
        loginBtn.disabled = true;
        loginBtn.classList.add('loading-state');
        btnText.style.opacity = '0';
        btnLoading.classList.remove('hidden');
    } else {
        loginBtn.disabled = false;
        loginBtn.classList.remove('loading-state');
        btnText.style.opacity = '1';
        btnLoading.classList.add('hidden');
    }
}

// Toggle password visibility
window.togglePassword = function() {
    const passwordInput = document.getElementById('password');
    const passwordEye = document.getElementById('password-eye');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        passwordEye.className = 'fas fa-eye-slash';
    } else {
        passwordInput.type = 'password';
        passwordEye.className = 'fas fa-eye';
    }
};

// Show forgot password modal
window.showForgotPassword = function() {
    const modal = document.getElementById('forgotPasswordModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    // Focus on email input
    setTimeout(() => {
        document.getElementById('resetEmail').focus();
    }, 100);
};

// Close forgot password modal
window.closeForgotPassword = function() {
    const modal = document.getElementById('forgotPasswordModal');
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
    
    // Clear input
    document.getElementById('resetEmail').value = '';
};

// Send password reset email
window.sendPasswordReset = async function() {
    const email = document.getElementById('resetEmail').value.trim();
    
    if (!email) {
        showAlert('يرجى إدخال البريد الإلكتروني', 'warning');
        return;
    }
    
    try {
        await sendPasswordResetEmail(window.auth, email);
        showAlert('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني', 'success');
        closeForgotPassword();
    } catch (error) {
        console.error('Password reset error:', error);
        let errorMessage = 'حدث خطأ أثناء إرسال رابط الاستعادة';
        
        switch (error.code) {
            case 'auth/user-not-found':
                errorMessage = 'البريد الإلكتروني غير مسجل';
                break;
            case 'auth/invalid-email':
                errorMessage = 'البريد الإلكتروني غير صالح';
                break;
        }
        
        showAlert(errorMessage, 'danger');
    }
};

// Go back to main page
window.goBack = function() {
    window.location.href = 'index.html';
};

// Show alert message
function showAlert(message, type = 'info') {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} login-alert`;
    alertDiv.innerHTML = `
        <i class="fas fa-${getAlertIcon(type)}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        alertDiv.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.parentNode.removeChild(alertDiv);
            }
        }, 300);
    }, 5000);
}

// Get alert icon based on type
function getAlertIcon(type) {
    const icons = {
        success: 'check-circle',
        warning: 'exclamation-triangle',
        danger: 'exclamation-circle',
        info: 'info-circle'
    };
    return icons[type] || 'info-circle';
}

// Close modal when clicking outside
window.addEventListener('click', function(e) {
    const modal = document.getElementById('forgotPasswordModal');
    if (e.target === modal) {
        closeForgotPassword();
    }
});

// Handle Enter key in reset email input
document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        const modal = document.getElementById('forgotPasswordModal');
        if (modal.style.display === 'block') {
            sendPasswordReset();
        }
    }
});