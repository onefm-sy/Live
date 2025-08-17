// Firebase modules
import { 
    collection, 
    getDocs, 
    query, 
    where, 
    onSnapshot,
    addDoc,
    updateDoc,
    deleteDoc,
    doc 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import { 
    onAuthStateChanged, 
    signInWithEmailAndPassword,
    signOut 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Global variables
let currentUser = null;
let userRole = null;
let userOffice = null;

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

// Initialize application
function initializeApp() {
    // Check authentication state
    onAuthStateChanged(window.auth, (user) => {
        if (user) {
            currentUser = user;
            loadUserProfile();
        } else {
            currentUser = null;
            hideAdminElements();
        }
    });

    // Load statistics
    loadOfficeStatistics();
    
    // Set up real-time listeners
    setupRealtimeListeners();
}

// Load user profile and permissions
async function loadUserProfile() {
    try {
        const userDoc = await getDocs(query(
            collection(window.db, 'users'),
            where('email', '==', currentUser.email)
        ));

        if (!userDoc.empty) {
            const userData = userDoc.docs[0].data();
            userRole = userData.role;
            userOffice = userData.office;
            
            // Show/hide elements based on role
            updateUIBasedOnRole();
        }
    } catch (error) {
        console.error('Error loading user profile:', error);
    }
}

// Update UI based on user role
function updateUIBasedOnRole() {
    const adminElements = document.querySelectorAll('.admin-only');
    
    if (userRole === 'admin' || userRole === 'general_manager') {
        adminElements.forEach(el => el.classList.add('show'));
    } else {
        adminElements.forEach(el => el.classList.remove('show'));
    }
}

// Hide admin elements
function hideAdminElements() {
    const adminElements = document.querySelectorAll('.admin-only');
    adminElements.forEach(el => el.classList.remove('show'));
}

// Load office statistics
async function loadOfficeStatistics() {
    try {
        // Load Qamishli statistics
        const qamishliProjects = await getDocs(query(
            collection(window.db, 'projects'),
            where('office', '==', 'qamishli'),
            where('status', '==', 'active')
        ));

        const qamishliEmployees = await getDocs(query(
            collection(window.db, 'users'),
            where('office', '==', 'qamishli')
        ));

        // Load Damascus statistics
        const damascusProjects = await getDocs(query(
            collection(window.db, 'projects'),
            where('office', '==', 'damascus'),
            where('status', '==', 'active')
        ));

        const damascusEmployees = await getDocs(query(
            collection(window.db, 'users'),
            where('office', '==', 'damascus')
        ));

        // Update UI
        updateStatistics('qamishli', qamishliProjects.size, qamishliEmployees.size);
        updateStatistics('damascus', damascusProjects.size, damascusEmployees.size);

    } catch (error) {
        console.error('Error loading statistics:', error);
    }
}

// Update statistics in UI
function updateStatistics(office, projectsCount, employeesCount) {
    const projectsElement = document.getElementById(`${office}-projects`);
    const employeesElement = document.getElementById(`${office}-employees`);

    if (projectsElement) {
        animateNumber(projectsElement, projectsCount);
    }
    
    if (employeesElement) {
        animateNumber(employeesElement, employeesCount);
    }
}

// Animate number counting
function animateNumber(element, targetNumber) {
    const startNumber = 0;
    const duration = 1000;
    const startTime = performance.now();

    function updateNumber(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        const currentNumber = Math.floor(startNumber + (targetNumber - startNumber) * progress);
        element.textContent = currentNumber;

        if (progress < 1) {
            requestAnimationFrame(updateNumber);
        }
    }

    requestAnimationFrame(updateNumber);
}

// Setup real-time listeners
function setupRealtimeListeners() {
    // Listen for project changes
    const projectsRef = collection(window.db, 'projects');
    onSnapshot(projectsRef, (snapshot) => {
        loadOfficeStatistics();
    });

    // Listen for user changes
    const usersRef = collection(window.db, 'users');
    onSnapshot(usersRef, (snapshot) => {
        loadOfficeStatistics();
    });
}

// Select office function
window.selectOffice = function(office) {
    // Check if user has permission for this office
    if (userRole && userRole !== 'admin' && userRole !== 'general_manager') {
        if (userOffice !== office) {
            showAlert('عذراً، ليس لديك صلاحية للوصول إلى هذا المكتب', 'warning');
            return;
        }
    }

    // Store selected office in session storage
    sessionStorage.setItem('selectedOffice', office);
    
    // Show loading animation
    showLoading();
    
    // Navigate to login page
    setTimeout(() => {
        window.location.href = 'login.html';
    }, 1000);
};

// Show loading animation
function showLoading() {
    const body = document.body;
    const loadingOverlay = document.createElement('div');
    loadingOverlay.className = 'loading-overlay';
    loadingOverlay.innerHTML = `
        <div class="loading-content">
            <div class="spinner"></div>
            <p>جاري التحميل...</p>
        </div>
    `;
    
    // Add loading styles
    loadingOverlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(255, 255, 255, 0.9);
        backdrop-filter: blur(5px);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 9999;
    `;
    
    const loadingContent = loadingOverlay.querySelector('.loading-content');
    loadingContent.style.cssText = `
        text-align: center;
        color: var(--primary-color);
    `;
    
    body.appendChild(loadingOverlay);
}

// Show alert message
function showAlert(message, type = 'info') {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.innerHTML = `
        <i class="fas fa-${getAlertIcon(type)}"></i>
        <span>${message}</span>
    `;
    
    // Style the alert
    alertDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        max-width: 400px;
        animation: slideInRight 0.3s ease-out;
    `;
    
    document.body.appendChild(alertDiv);
    
    // Remove alert after 5 seconds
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

// Add CSS animations for alerts
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            opacity: 0;
            transform: translateX(100%);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }
    
    @keyframes slideOutRight {
        from {
            opacity: 1;
            transform: translateX(0);
        }
        to {
            opacity: 0;
            transform: translateX(100%);
        }
    }
    
    .alert {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .alert i {
        font-size: 1.2rem;
    }
`;
document.head.appendChild(style);

// Utility functions
window.utils = {
    formatDate: function(date) {
        if (!date) return '-';
        const d = date.toDate ? date.toDate() : new Date(date);
        return d.toLocaleDateString('ar-SA', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    },
    
    formatTime: function(date) {
        if (!date) return '-';
        const d = date.toDate ? date.toDate() : new Date(date);
        return d.toLocaleTimeString('ar-SA', {
            hour: '2-digit',
            minute: '2-digit'
        });
    },
    
    formatCurrency: function(amount) {
        if (!amount) return '0 ل.س';
        return new Intl.NumberFormat('ar-SA').format(amount) + ' ل.س';
    },
    
    getStatusBadge: function(status) {
        const statusMap = {
            'active': { class: 'status-active', text: 'نشط' },
            'pending': { class: 'status-pending', text: 'معلق' },
            'completed': { class: 'status-completed', text: 'مكتمل' },
            'cancelled': { class: 'status-cancelled', text: 'ملغى' },
            'in_progress': { class: 'status-active', text: 'قيد التنفيذ' },
            'delayed': { class: 'status-warning', text: 'متأخر' }
        };
        
        const statusInfo = statusMap[status] || { class: 'status-pending', text: status };
        return `<span class="status-badge ${statusInfo.class}">${statusInfo.text}</span>`;
    }
};

// Export functions for use in other files
window.appFunctions = {
    loadOfficeStatistics,
    showAlert,
    showLoading,
    getCurrentUser: () => currentUser,
    getUserRole: () => userRole,
    getUserOffice: () => userOffice
};