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
    doc,
    onSnapshot,
    serverTimestamp,
    Timestamp 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import { 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Global variables
let currentUser = null;
let userData = null;
let todayAttendance = null;
let currentBreakStart = null;
let clockInterval = null;
let breakInterval = null;
let currentWeekStart = null;

// Initialize attendance system
document.addEventListener('DOMContentLoaded', function() {
    initializeAttendance();
});

// Initialize attendance system
function initializeAttendance() {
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
        updateUIBasedOnRole();
    }

    // Start clock
    startClock();
    
    // Set current week
    setCurrentWeek();
    
    // Load initial data
    loadAttendanceData();
    
    // Setup event listeners
    setupEventListeners();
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
            updateUIBasedOnRole();
        }
    } catch (error) {
        console.error('Error loading user data:', error);
    }
}

// Update UI based on user role
function updateUIBasedOnRole() {
    if (!userData) return;
    
    const adminElements = document.querySelectorAll('.admin-only');
    
    if (userData.role === 'admin' || userData.role === 'general_manager') {
        adminElements.forEach(el => el.classList.add('show'));
        loadEmployeesForReport();
    }
}

// Start clock
function startClock() {
    function updateClock() {
        const now = new Date();
        
        // Update time
        const timeString = now.toLocaleTimeString('ar-SA', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });
        document.getElementById('currentTime').textContent = timeString;
        
        // Update date
        const dateString = now.toLocaleDateString('ar-SA', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        document.getElementById('currentDate').textContent = dateString;
    }
    
    updateClock();
    clockInterval = setInterval(updateClock, 1000);
}

// Set current week
function setCurrentWeek() {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    currentWeekStart = startOfWeek;
    updateWeekDisplay();
}

// Update week display
function updateWeekDisplay() {
    const endOfWeek = new Date(currentWeekStart);
    endOfWeek.setDate(currentWeekStart.getDate() + 6);
    
    const weekText = `${formatDateShort(currentWeekStart)} - ${formatDateShort(endOfWeek)}`;
    document.getElementById('currentWeek').textContent = weekText;
}

// Load attendance data
async function loadAttendanceData() {
    try {
        await loadTodayAttendance();
        await loadWeeklySummary();
        await loadWeeklyCalendar();
        await loadAttendanceHistory();
        
        // Setup real-time listener for today's attendance
        setupTodayAttendanceListener();
        
    } catch (error) {
        console.error('Error loading attendance data:', error);
    }
}

// Load today's attendance
async function loadTodayAttendance() {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const attendanceQuery = query(
            collection(window.db, 'attendance'),
            where('userId', '==', currentUser.uid),
            where('date', '>=', today)
        );
        
        const attendanceSnapshot = await getDocs(attendanceQuery);
        
        if (!attendanceSnapshot.empty) {
            todayAttendance = {
                id: attendanceSnapshot.docs[0].id,
                ...attendanceSnapshot.docs[0].data()
            };
        } else {
            todayAttendance = null;
        }
        
        updateTodayStatus();
        
    } catch (error) {
        console.error('Error loading today attendance:', error);
    }
}

// Update today's status display
function updateTodayStatus() {
    const statusBadge = document.getElementById('todayStatus');
    const checkInBtn = document.getElementById('checkInBtn');
    const checkOutBtn = document.getElementById('checkOutBtn');
    const startBreakBtn = document.getElementById('startBreakBtn');
    const endBreakBtn = document.getElementById('endBreakBtn');
    
    if (!todayAttendance) {
        // Not checked in yet
        statusBadge.textContent = 'لم يتم التسجيل';
        statusBadge.className = 'status-badge';
        
        checkInBtn.disabled = false;
        checkOutBtn.disabled = true;
        startBreakBtn.disabled = true;
        endBreakBtn.disabled = true;
        
        document.getElementById('checkInTime').textContent = '--:--';
        document.getElementById('checkOutTime').textContent = '--:--';
        document.getElementById('totalHours').textContent = '0:00';
        document.getElementById('breakTime').textContent = '0:00';
        
    } else if (todayAttendance.checkOut) {
        // Already checked out
        statusBadge.textContent = 'تم الانصراف';
        statusBadge.className = 'status-badge status-finished';
        
        checkInBtn.disabled = true;
        checkOutBtn.disabled = true;
        startBreakBtn.disabled = true;
        endBreakBtn.disabled = true;
        
        updateTimeDisplays();
        
    } else if (todayAttendance.breakStart && !todayAttendance.breakEnd) {
        // On break
        statusBadge.textContent = 'في الاستراحة';
        statusBadge.className = 'status-badge status-on-break';
        
        checkInBtn.disabled = true;
        checkOutBtn.disabled = true;
        startBreakBtn.disabled = true;
        endBreakBtn.disabled = false;
        
        currentBreakStart = todayAttendance.breakStart.toDate();
        startBreakTimer();
        updateTimeDisplays();
        
    } else {
        // Working
        statusBadge.textContent = 'في العمل';
        statusBadge.className = 'status-badge status-working';
        
        checkInBtn.disabled = true;
        checkOutBtn.disabled = false;
        startBreakBtn.disabled = false;
        endBreakBtn.disabled = true;
        
        updateTimeDisplays();
    }
}

// Update time displays
function updateTimeDisplays() {
    if (!todayAttendance) return;
    
    // Check in time
    if (todayAttendance.checkIn) {
        const checkInTime = todayAttendance.checkIn.toDate();
        document.getElementById('checkInTime').textContent = formatTime(checkInTime);
    }
    
    // Check out time
    if (todayAttendance.checkOut) {
        const checkOutTime = todayAttendance.checkOut.toDate();
        document.getElementById('checkOutTime').textContent = formatTime(checkOutTime);
    }
    
    // Total hours
    if (todayAttendance.checkIn) {
        const startTime = todayAttendance.checkIn.toDate();
        const endTime = todayAttendance.checkOut ? todayAttendance.checkOut.toDate() : new Date();
        const totalMs = endTime - startTime;
        
        // Subtract break time
        let breakMs = 0;
        if (todayAttendance.totalBreakTime) {
            breakMs = todayAttendance.totalBreakTime * 60 * 1000; // Convert minutes to milliseconds
        }
        
        const workMs = totalMs - breakMs;
        document.getElementById('totalHours').textContent = formatDuration(workMs);
    }
    
    // Break time
    const breakMinutes = todayAttendance.totalBreakTime || 0;
    document.getElementById('breakTime').textContent = formatMinutes(breakMinutes);
}

// Check in
window.checkIn = async function() {
    try {
        const now = new Date();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const attendanceData = {
            userId: currentUser.uid,
            userName: userData.name,
            office: userData.office,
            date: today,
            checkIn: now,
            status: 'present',
            totalBreakTime: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };
        
        const docRef = await addDoc(collection(window.db, 'attendance'), attendanceData);
        
        todayAttendance = {
            id: docRef.id,
            ...attendanceData,
            checkIn: Timestamp.fromDate(now),
            date: Timestamp.fromDate(today)
        };
        
        updateTodayStatus();
        showAlert('تم تسجيل الحضور بنجاح', 'success');
        
    } catch (error) {
        console.error('Error checking in:', error);
        showAlert('حدث خطأ أثناء تسجيل الحضور', 'danger');
    }
};

// Check out
window.checkOut = async function() {
    if (!todayAttendance) return;
    
    try {
        const now = new Date();
        
        // End any active break
        if (todayAttendance.breakStart && !todayAttendance.breakEnd) {
            await endBreakInternal();
        }
        
        await updateDoc(doc(window.db, 'attendance', todayAttendance.id), {
            checkOut: now,
            updatedAt: serverTimestamp()
        });
        
        todayAttendance.checkOut = Timestamp.fromDate(now);
        
        updateTodayStatus();
        showAlert('تم تسجيل الانصراف بنجاح', 'success');
        
    } catch (error) {
        console.error('Error checking out:', error);
        showAlert('حدث خطأ أثناء تسجيل الانصراف', 'danger');
    }
};

// Start break
window.startBreak = async function() {
    if (!todayAttendance) return;
    
    try {
        const now = new Date();
        
        await updateDoc(doc(window.db, 'attendance', todayAttendance.id), {
            breakStart: now,
            updatedAt: serverTimestamp()
        });
        
        todayAttendance.breakStart = Timestamp.fromDate(now);
        todayAttendance.breakEnd = null;
        currentBreakStart = now;
        
        startBreakTimer();
        updateTodayStatus();
        showAlert('تم بدء الاستراحة', 'info');
        
    } catch (error) {
        console.error('Error starting break:', error);
        showAlert('حدث خطأ أثناء بدء الاستراحة', 'danger');
    }
};

// End break
window.endBreak = async function() {
    await endBreakInternal();
    showAlert('تم إنهاء الاستراحة', 'info');
};

// End break internal
async function endBreakInternal() {
    if (!todayAttendance || !todayAttendance.breakStart) return;
    
    try {
        const now = new Date();
        const breakStart = todayAttendance.breakStart.toDate();
        const breakDuration = Math.floor((now - breakStart) / (1000 * 60)); // Minutes
        
        const totalBreakTime = (todayAttendance.totalBreakTime || 0) + breakDuration;
        
        await updateDoc(doc(window.db, 'attendance', todayAttendance.id), {
            breakEnd: now,
            totalBreakTime: totalBreakTime,
            updatedAt: serverTimestamp()
        });
        
        todayAttendance.breakEnd = Timestamp.fromDate(now);
        todayAttendance.totalBreakTime = totalBreakTime;
        todayAttendance.breakStart = null;
        
        stopBreakTimer();
        updateTodayStatus();
        
    } catch (error) {
        console.error('Error ending break:', error);
        throw error;
    }
}

// Start break timer
function startBreakTimer() {
    if (breakInterval) clearInterval(breakInterval);
    
    breakInterval = setInterval(() => {
        if (currentBreakStart) {
            const now = new Date();
            const breakDuration = now - currentBreakStart;
            document.getElementById('currentBreakTime').textContent = formatDuration(breakDuration);
        }
    }, 1000);
}

// Stop break timer
function stopBreakTimer() {
    if (breakInterval) {
        clearInterval(breakInterval);
        breakInterval = null;
    }
    currentBreakStart = null;
    document.getElementById('currentBreakTime').textContent = '0:00';
}

// Load weekly summary
async function loadWeeklySummary() {
    try {
        const weekEnd = new Date(currentWeekStart);
        weekEnd.setDate(currentWeekStart.getDate() + 7);
        
        const attendanceQuery = query(
            collection(window.db, 'attendance'),
            where('userId', '==', currentUser.uid),
            where('date', '>=', currentWeekStart),
            where('date', '<', weekEnd)
        );
        
        const attendanceSnapshot = await getDocs(attendanceQuery);
        
        let totalHours = 0;
        let daysWorked = 0;
        let totalDays = 5; // Working days in a week
        
        attendanceSnapshot.docs.forEach(doc => {
            const attendance = doc.data();
            if (attendance.checkIn && attendance.checkOut) {
                const checkIn = attendance.checkIn.toDate();
                const checkOut = attendance.checkOut.toDate();
                const workHours = (checkOut - checkIn) / (1000 * 60 * 60); // Hours
                
                // Subtract break time
                const breakHours = (attendance.totalBreakTime || 0) / 60;
                totalHours += Math.max(0, workHours - breakHours);
                daysWorked++;
            }
        });
        
        const avgHours = daysWorked > 0 ? totalHours / daysWorked : 0;
        const attendanceRate = Math.round((daysWorked / totalDays) * 100);
        
        // Update UI
        document.getElementById('weekDaysWorked').textContent = daysWorked;
        document.getElementById('weekTotalHours').textContent = formatHours(totalHours);
        document.getElementById('weekAvgHours').textContent = formatHours(avgHours);
        document.getElementById('weekAttendanceRate').textContent = `${attendanceRate}%`;
        
    } catch (error) {
        console.error('Error loading weekly summary:', error);
    }
}

// Load weekly calendar
async function loadWeeklyCalendar() {
    try {
        const calendar = document.getElementById('weeklyCalendar');
        const weekEnd = new Date(currentWeekStart);
        weekEnd.setDate(currentWeekStart.getDate() + 7);
        
        // Load attendance data for the week
        const attendanceQuery = query(
            collection(window.db, 'attendance'),
            where('userId', '==', currentUser.uid),
            where('date', '>=', currentWeekStart),
            where('date', '<', weekEnd)
        );
        
        const attendanceSnapshot = await getDocs(attendanceQuery);
        const attendanceMap = new Map();
        
        attendanceSnapshot.docs.forEach(doc => {
            const attendance = doc.data();
            const dateKey = attendance.date.toDate().toDateString();
            attendanceMap.set(dateKey, attendance);
        });
        
        // Generate calendar days
        const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const today = new Date().toDateString();
        
        calendar.innerHTML = '';
        
        for (let i = 0; i < 7; i++) {
            const date = new Date(currentWeekStart);
            date.setDate(currentWeekStart.getDate() + i);
            
            const dayElement = document.createElement('div');
            dayElement.className = 'calendar-day';
            
            const isToday = date.toDateString() === today;
            const isWeekend = i === 5 || i === 6; // Friday and Saturday
            const attendance = attendanceMap.get(date.toDateString());
            
            if (isToday) {
                dayElement.classList.add('today');
            } else if (isWeekend) {
                dayElement.classList.add('weekend');
            } else if (attendance) {
                if (attendance.checkIn && attendance.checkOut) {
                    dayElement.classList.add('present');
                } else if (attendance.checkIn) {
                    dayElement.classList.add('present');
                }
            } else if (date < new Date() && !isWeekend) {
                dayElement.classList.add('absent');
            }
            
            dayElement.innerHTML = `
                <div class="day-name">${days[i]}</div>
                <div class="day-number">${date.getDate()}</div>
                <div class="day-status">
                    ${getAttendanceStatus(attendance, isWeekend, date < new Date())}
                </div>
            `;
            
            calendar.appendChild(dayElement);
        }
        
    } catch (error) {
        console.error('Error loading weekly calendar:', error);
    }
}

// Get attendance status text
function getAttendanceStatus(attendance, isWeekend, isPast) {
    if (isWeekend) return 'عطلة';
    if (!attendance) return isPast ? 'غائب' : '';
    if (attendance.checkIn && attendance.checkOut) return 'حاضر';
    if (attendance.checkIn) return 'حاضر';
    return 'غائب';
}

// Load attendance history
async function loadAttendanceHistory() {
    try {
        const historyQuery = query(
            collection(window.db, 'attendance'),
            where('userId', '==', currentUser.uid),
            orderBy('date', 'desc'),
            limit(10)
        );
        
        const historySnapshot = await getDocs(historyQuery);
        
        displayAttendanceHistory(historySnapshot.docs);
        
    } catch (error) {
        console.error('Error loading attendance history:', error);
    }
}

// Display attendance history
function displayAttendanceHistory(records) {
    const tbody = document.getElementById('historyTableBody');
    
    if (records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="no-data">لا توجد سجلات</td></tr>';
        return;
    }
    
    tbody.innerHTML = records.map(doc => {
        const record = doc.data();
        const date = record.date.toDate();
        const checkIn = record.checkIn ? record.checkIn.toDate() : null;
        const checkOut = record.checkOut ? record.checkOut.toDate() : null;
        
        let totalHours = '0:00';
        let status = 'غائب';
        let statusClass = 'status-absent';
        
        if (checkIn && checkOut) {
            const workMs = checkOut - checkIn;
            const breakMs = (record.totalBreakTime || 0) * 60 * 1000;
            totalHours = formatDuration(workMs - breakMs);
            status = 'حاضر';
            statusClass = 'status-present';
        } else if (checkIn) {
            status = 'لم ينصرف';
            statusClass = 'status-late';
        }
        
        return `
            <tr>
                <td>${formatDate(date)}</td>
                <td>${checkIn ? formatTime(checkIn) : '--:--'}</td>
                <td>${checkOut ? formatTime(checkOut) : '--:--'}</td>
                <td>${totalHours}</td>
                <td>${formatMinutes(record.totalBreakTime || 0)}</td>
                <td><span class="${statusClass}">${status}</span></td>
            </tr>
        `;
    }).join('');
}

// Setup today's attendance listener
function setupTodayAttendanceListener() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const attendanceQuery = query(
        collection(window.db, 'attendance'),
        where('userId', '==', currentUser.uid),
        where('date', '>=', today)
    );
    
    onSnapshot(attendanceQuery, (snapshot) => {
        if (!snapshot.empty) {
            todayAttendance = {
                id: snapshot.docs[0].id,
                ...snapshot.docs[0].data()
            };
        } else {
            todayAttendance = null;
        }
        updateTodayStatus();
    });
}

// Setup event listeners
function setupEventListeners() {
    // Modal close events
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            closeModal(e.target.id);
        }
    });
}

// Navigation functions
window.previousWeek = function() {
    currentWeekStart.setDate(currentWeekStart.getDate() - 7);
    updateWeekDisplay();
    loadWeeklySummary();
    loadWeeklyCalendar();
};

window.nextWeek = function() {
    const today = new Date();
    const nextWeek = new Date(currentWeekStart);
    nextWeek.setDate(currentWeekStart.getDate() + 7);
    
    if (nextWeek <= today) {
        currentWeekStart.setDate(currentWeekStart.getDate() + 7);
        updateWeekDisplay();
        loadWeeklySummary();
        loadWeeklyCalendar();
    }
};

// Modal functions
window.showAttendanceReportModal = function() {
    const modal = document.getElementById('attendanceReportModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    // Set default dates
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 30);
    
    document.getElementById('reportStartDate').value = formatDateInput(startDate);
    document.getElementById('reportEndDate').value = formatDateInput(endDate);
};

window.showFullHistoryModal = function() {
    const modal = document.getElementById('fullHistoryModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    loadFullHistory();
    populateMonthFilter();
};

window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
};

// Load employees for report (admin only)
async function loadEmployeesForReport() {
    try {
        const office = userData.role === 'admin' ? null : userData.office;
        
        const employeesQuery = office
            ? query(collection(window.db, 'users'), where('office', '==', office))
            : collection(window.db, 'users');
        
        const employeesSnapshot = await getDocs(employeesQuery);
        
        const select = document.getElementById('reportEmployee');
        select.innerHTML = '<option value="">جميع الموظفين</option>';
        
        employeesSnapshot.docs.forEach(doc => {
            const employee = doc.data();
            const option = document.createElement('option');
            option.value = doc.id;
            option.textContent = employee.name;
            select.appendChild(option);
        });
        
    } catch (error) {
        console.error('Error loading employees:', error);
    }
}

// Generate report
window.generateReport = async function() {
    try {
        const startDate = new Date(document.getElementById('reportStartDate').value);
        const endDate = new Date(document.getElementById('reportEndDate').value);
        const employeeId = document.getElementById('reportEmployee').value;
        
        if (!startDate || !endDate) {
            showAlert('يرجى تحديد تاريخي البداية والنهاية', 'warning');
            return;
        }
        
        endDate.setHours(23, 59, 59, 999);
        
        let attendanceQuery;
        if (employeeId) {
            attendanceQuery = query(
                collection(window.db, 'attendance'),
                where('userId', '==', employeeId),
                where('date', '>=', startDate),
                where('date', '<=', endDate),
                orderBy('date', 'desc')
            );
        } else {
            const office = userData.role === 'admin' ? null : userData.office;
            attendanceQuery = office
                ? query(
                    collection(window.db, 'attendance'),
                    where('office', '==', office),
                    where('date', '>=', startDate),
                    where('date', '<=', endDate),
                    orderBy('date', 'desc')
                  )
                : query(
                    collection(window.db, 'attendance'),
                    where('date', '>=', startDate),
                    where('date', '<=', endDate),
                    orderBy('date', 'desc')
                  );
        }
        
        const attendanceSnapshot = await getDocs(attendanceQuery);
        
        // Process data
        let totalRecords = 0;
        let presentDays = 0;
        let totalHours = 0;
        let totalBreakTime = 0;
        
        attendanceSnapshot.docs.forEach(doc => {
            const record = doc.data();
            totalRecords++;
            
            if (record.checkIn && record.checkOut) {
                presentDays++;
                const workMs = record.checkOut.toDate() - record.checkIn.toDate();
                const breakMs = (record.totalBreakTime || 0) * 60 * 1000;
                totalHours += (workMs - breakMs) / (1000 * 60 * 60);
                totalBreakTime += record.totalBreakTime || 0;
            }
        });
        
        const attendanceRate = totalRecords > 0 ? Math.round((presentDays / totalRecords) * 100) : 0;
        const avgHours = presentDays > 0 ? totalHours / presentDays : 0;
        
        // Display summary
        const summary = document.getElementById('reportSummary');
        summary.innerHTML = `
            <div class="summary-stats">
                <div class="summary-stat">
                    <h4>${totalRecords}</h4>
                    <p>إجمالي الأيام</p>
                </div>
                <div class="summary-stat">
                    <h4>${presentDays}</h4>
                    <p>أيام الحضور</p>
                </div>
                <div class="summary-stat">
                    <h4>${attendanceRate}%</h4>
                    <p>معدل الحضور</p>
                </div>
                <div class="summary-stat">
                    <h4>${formatHours(totalHours)}</h4>
                    <p>إجمالي الساعات</p>
                </div>
                <div class="summary-stat">
                    <h4>${formatHours(avgHours)}</h4>
                    <p>متوسط الساعات اليومية</p>
                </div>
                <div class="summary-stat">
                    <h4>${formatMinutes(totalBreakTime)}</h4>
                    <p>إجمالي الاستراحة</p>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('Error generating report:', error);
        showAlert('حدث خطأ أثناء إنشاء التقرير', 'danger');
    }
};

// Export report
window.exportReport = function() {
    // This would typically generate a PDF or Excel file
    showAlert('سيتم إضافة ميزة التصدير قريباً', 'info');
};

// Load full history
async function loadFullHistory() {
    try {
        const historyQuery = query(
            collection(window.db, 'attendance'),
            where('userId', '==', currentUser.uid),
            orderBy('date', 'desc'),
            limit(100)
        );
        
        const historySnapshot = await getDocs(historyQuery);
        
        displayFullHistory(historySnapshot.docs);
        
    } catch (error) {
        console.error('Error loading full history:', error);
    }
}

// Display full history
function displayFullHistory(records) {
    const tbody = document.getElementById('fullHistoryTableBody');
    
    if (records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="no-data">لا توجد سجلات</td></tr>';
        return;
    }
    
    tbody.innerHTML = records.map(doc => {
        const record = doc.data();
        const date = record.date.toDate();
        const checkIn = record.checkIn ? record.checkIn.toDate() : null;
        const checkOut = record.checkOut ? record.checkOut.toDate() : null;
        
        let totalHours = '0:00';
        let status = 'غائب';
        let statusClass = 'status-absent';
        
        if (checkIn && checkOut) {
            const workMs = checkOut - checkIn;
            const breakMs = (record.totalBreakTime || 0) * 60 * 1000;
            totalHours = formatDuration(workMs - breakMs);
            status = 'حاضر';
            statusClass = 'status-present';
        } else if (checkIn) {
            status = 'لم ينصرف';
            statusClass = 'status-late';
        }
        
        return `
            <tr>
                <td>${formatDate(date)}</td>
                <td>${date.toLocaleDateString('ar-SA', { weekday: 'long' })}</td>
                <td>${checkIn ? formatTime(checkIn) : '--:--'}</td>
                <td>${checkOut ? formatTime(checkOut) : '--:--'}</td>
                <td>${totalHours}</td>
                <td>${formatMinutes(record.totalBreakTime || 0)}</td>
                <td><span class="${statusClass}">${status}</span></td>
                <td>${record.notes || '-'}</td>
            </tr>
        `;
    }).join('');
}

// Populate month filter
function populateMonthFilter() {
    const select = document.getElementById('historyMonth');
    const months = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
    ];
    
    select.innerHTML = '<option value="">جميع الشهور</option>';
    
    const currentYear = new Date().getFullYear();
    for (let i = 0; i < 12; i++) {
        const option = document.createElement('option');
        option.value = `${currentYear}-${String(i + 1).padStart(2, '0')}`;
        option.textContent = `${months[i]} ${currentYear}`;
        select.appendChild(option);
    }
}

// Filter history
window.filterHistory = function() {
    // This would filter the displayed history based on search criteria
    console.log('Filter history functionality to be implemented');
};

// Utility functions
function formatTime(date) {
    return date.toLocaleTimeString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
}

function formatDate(date) {
    return date.toLocaleDateString('ar-SA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });
}

function formatDateShort(date) {
    return date.toLocaleDateString('ar-SA', {
        month: 'short',
        day: 'numeric'
    });
}

function formatDateInput(date) {
    return date.toISOString().split('T')[0];
}

function formatDuration(ms) {
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}:${String(minutes).padStart(2, '0')}`;
}

function formatHours(hours) {
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return `${h}:${String(m).padStart(2, '0')}`;
}

function formatMinutes(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h}:${String(m).padStart(2, '0')}`;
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

// Cleanup on page unload
window.addEventListener('beforeunload', function() {
    if (clockInterval) clearInterval(clockInterval);
    if (breakInterval) clearInterval(breakInterval);
});