// Firebase modules
import { 
    collection, 
    getDocs, 
    query, 
    where, 
    orderBy,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import { 
    ref,
    uploadBytes,
    getDownloadURL,
    deleteObject,
    getMetadata,
    listAll
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js";

import { 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// Global variables
let currentUser = null;
let userData = null;
let currentFolder = '';
let allFiles = [];
let filteredFiles = [];
let selectedFiles = [];
let currentView = 'grid';
let contextMenuTarget = null;
let dragCounter = 0;

// File type icons mapping
const fileTypeIcons = {
    // Images
    'jpg': 'fas fa-image',
    'jpeg': 'fas fa-image', 
    'png': 'fas fa-image',
    'gif': 'fas fa-image',
    'bmp': 'fas fa-image',
    'svg': 'fas fa-image',
    'webp': 'fas fa-image',
    
    // Videos
    'mp4': 'fas fa-video',
    'avi': 'fas fa-video',
    'mov': 'fas fa-video',
    'wmv': 'fas fa-video',
    'flv': 'fas fa-video',
    'webm': 'fas fa-video',
    'mkv': 'fas fa-video',
    
    // Audio
    'mp3': 'fas fa-music',
    'wav': 'fas fa-music',
    'flac': 'fas fa-music',
    'aac': 'fas fa-music',
    'ogg': 'fas fa-music',
    'wma': 'fas fa-music',
    
    // Documents
    'pdf': 'fas fa-file-pdf',
    'doc': 'fas fa-file-word',
    'docx': 'fas fa-file-word',
    'xls': 'fas fa-file-excel',
    'xlsx': 'fas fa-file-excel',
    'ppt': 'fas fa-file-powerpoint',
    'pptx': 'fas fa-file-powerpoint',
    'txt': 'fas fa-file-alt',
    'rtf': 'fas fa-file-alt',
    
    // Archives
    'zip': 'fas fa-file-archive',
    'rar': 'fas fa-file-archive',
    '7z': 'fas fa-file-archive',
    'tar': 'fas fa-file-archive',
    'gz': 'fas fa-file-archive',
    
    // Code
    'html': 'fas fa-file-code',
    'css': 'fas fa-file-code',
    'js': 'fas fa-file-code',
    'php': 'fas fa-file-code',
    'py': 'fas fa-file-code',
    'java': 'fas fa-file-code',
    'cpp': 'fas fa-file-code',
    'c': 'fas fa-file-code',
    
    // Default
    'default': 'fas fa-file'
};

// Initialize files manager
document.addEventListener('DOMContentLoaded', function() {
    initializeFilesManager();
});

// Initialize files manager
function initializeFilesManager() {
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
    }

    // Setup event listeners
    setupEventListeners();
    
    // Load initial data
    loadFilesData();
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
        }
    } catch (error) {
        console.error('Error loading user data:', error);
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

    // Context menu
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('click', hideContextMenu);

    // File input change
    const fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.addEventListener('change', handleFileSelection);
    }

    // Drag and drop
    const uploadArea = document.getElementById('uploadArea');
    if (uploadArea) {
        uploadArea.addEventListener('dragover', handleDragOver);
        uploadArea.addEventListener('dragleave', handleDragLeave);
        uploadArea.addEventListener('drop', handleFileDrop);
        uploadArea.addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });
    }

    // Global drag and drop for main area
    document.addEventListener('dragenter', handleGlobalDragEnter);
    document.addEventListener('dragleave', handleGlobalDragLeave);
    document.addEventListener('dragover', handleGlobalDragOver);
    document.addEventListener('drop', handleGlobalDrop);

    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
}

// Load files data
async function loadFilesData() {
    try {
        showLoadingState();
        
        // Load files from Firestore
        await loadFiles();
        
        // Load storage stats
        await loadStorageStats();
        
        // Display files
        displayFiles();
        
        hideLoadingState();
        
    } catch (error) {
        console.error('Error loading files data:', error);
        hideLoadingState();
        showAlert('حدث خطأ أثناء تحميل الملفات', 'danger');
    }
}

// Load files from Firestore
async function loadFiles() {
    try {
        const office = getUserOfficeFilter();
        
        let filesQuery;
        if (office) {
            filesQuery = query(
                collection(window.db, 'files'),
                where('office', '==', office),
                orderBy('createdAt', 'desc')
            );
        } else {
            filesQuery = query(
                collection(window.db, 'files'),
                orderBy('createdAt', 'desc')
            );
        }
        
        const filesSnapshot = await getDocs(filesQuery);
        
        allFiles = filesSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        // Filter by current folder
        filteredFiles = allFiles.filter(file => {
            const filePath = file.path || '';
            return filePath.startsWith(currentFolder);
        });
        
    } catch (error) {
        console.error('Error loading files:', error);
        allFiles = [];
        filteredFiles = [];
    }
}

// Get user office filter
function getUserOfficeFilter() {
    if (!userData) return null;
    
    // Admin can see all files
    if (userData.role === 'admin' || userData.role === 'general_manager') {
        return null;
    }
    
    return userData.office;
}

// Load storage statistics
async function loadStorageStats() {
    try {
        // Calculate total size from files
        let totalSize = 0;
        let fileCount = 0;
        let folderCount = 0;
        let sharedCount = 0;
        
        allFiles.forEach(file => {
            if (file.type === 'folder') {
                folderCount++;
            } else {
                fileCount++;
                totalSize += file.size || 0;
                if (file.shared) {
                    sharedCount++;
                }
            }
        });
        
        // Update UI
        const totalSpaceGB = 1; // 1 GB limit
        const usedSpaceMB = totalSize / (1024 * 1024);
        const usedSpaceGB = usedSpaceMB / 1024;
        const usagePercentage = (usedSpaceGB / totalSpaceGB) * 100;
        
        document.getElementById('storageUsed').style.width = `${Math.min(usagePercentage, 100)}%`;
        document.getElementById('usedSpace').textContent = formatFileSize(totalSize);
        document.getElementById('totalSpace').textContent = `/ ${totalSpaceGB} GB`;
        
        document.getElementById('totalFiles').textContent = fileCount;
        document.getElementById('totalFolders').textContent = folderCount;
        document.getElementById('sharedFiles').textContent = sharedCount;
        
    } catch (error) {
        console.error('Error loading storage stats:', error);
    }
}

// Display files
function displayFiles() {
    if (currentView === 'grid') {
        displayFilesGrid();
    } else {
        displayFilesList();
    }
    
    updateBreadcrumb();
}

// Display files in grid view
function displayFilesGrid() {
    const container = document.getElementById('filesGrid');
    const listContainer = document.getElementById('filesList');
    
    container.classList.remove('hidden');
    listContainer.classList.add('hidden');
    
    if (filteredFiles.length === 0) {
        container.innerHTML = `
            <div class="no-files">
                <i class="fas fa-folder-open"></i>
                <h3>لا توجد ملفات</h3>
                <p>ابدأ برفع الملفات أو إنشاء مجلد جديد</p>
                <button class="btn btn-primary" onclick="showUploadModal()">
                    <i class="fas fa-upload"></i>
                    رفع ملفات
                </button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filteredFiles.map(file => {
        const isSelected = selectedFiles.includes(file.id);
        const fileExtension = getFileExtension(file.name);
        const fileIcon = getFileIcon(file.type, fileExtension);
        
        return `
            <div class="file-item ${file.type === 'folder' ? 'folder' : ''} ${isSelected ? 'selected' : ''}" 
                 data-file-id="${file.id}" 
                 onclick="handleFileClick('${file.id}')"
                 ondblclick="handleFileDoubleClick('${file.id}')">
                
                <input type="checkbox" class="file-checkbox" 
                       ${isSelected ? 'checked' : ''}
                       onclick="event.stopPropagation(); toggleFileSelection('${file.id}')">
                
                ${file.thumbnail ? `
                    <div class="file-thumbnail">
                        <img src="${file.thumbnail}" alt="${file.name}">
                    </div>
                ` : `
                    <div class="file-icon ${getFileIconClass(file.type, fileExtension)}">
                        <i class="${fileIcon}"></i>
                    </div>
                `}
                
                <div class="file-name" title="${file.name}">${file.name}</div>
                <div class="file-details">
                    <span class="file-size">${file.type === 'folder' ? '' : formatFileSize(file.size)}</span>
                    <span class="file-date">${formatDate(file.updatedAt || file.createdAt)}</span>
                </div>
            </div>
        `;
    }).join('');
}

// Display files in list view
function displayFilesList() {
    const container = document.getElementById('filesGrid');
    const listContainer = document.getElementById('filesList');
    const tbody = document.getElementById('filesTableBody');
    
    container.classList.add('hidden');
    listContainer.classList.remove('hidden');
    
    if (filteredFiles.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="no-files">لا توجد ملفات</td></tr>';
        return;
    }
    
    tbody.innerHTML = filteredFiles.map(file => {
        const isSelected = selectedFiles.includes(file.id);
        const fileExtension = getFileExtension(file.name);
        const fileIcon = getFileIcon(file.type, fileExtension);
        
        return `
            <tr class="${isSelected ? 'selected' : ''}" data-file-id="${file.id}">
                <td>
                    <input type="checkbox" class="file-checkbox" 
                           ${isSelected ? 'checked' : ''}
                           onchange="toggleFileSelection('${file.id}')">
                </td>
                <td>
                    <div class="file-name-cell" onclick="handleFileClick('${file.id}')" 
                         ondblclick="handleFileDoubleClick('${file.id}')">
                        <div class="file-icon ${getFileIconClass(file.type, fileExtension)}">
                            <i class="${fileIcon}"></i>
                        </div>
                        <span title="${file.name}">${file.name}</span>
                    </div>
                </td>
                <td>
                    <span class="file-type-badge">${getFileTypeLabel(file.type, fileExtension)}</span>
                </td>
                <td>${file.type === 'folder' ? '-' : formatFileSize(file.size)}</td>
                <td>${formatDate(file.updatedAt || file.createdAt)}</td>
                <td>
                    <div class="file-owner">
                        <div class="owner-avatar">${file.ownerName ? file.ownerName.charAt(0).toUpperCase() : 'U'}</div>
                        <span>${file.ownerName || 'غير معروف'}</span>
                    </div>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-icon" onclick="downloadFile('${file.id}')" title="تحميل">
                            <i class="fas fa-download"></i>
                        </button>
                        <button class="btn-icon" onclick="shareFile('${file.id}')" title="مشاركة">
                            <i class="fas fa-share"></i>
                        </button>
                        <button class="btn-icon" onclick="renameFile('${file.id}')" title="إعادة تسمية">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon" onclick="deleteFile('${file.id}')" title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Update breadcrumb navigation
function updateBreadcrumb() {
    const breadcrumb = document.getElementById('breadcrumb');
    const pathParts = currentFolder.split('/').filter(part => part);
    
    let breadcrumbHTML = `
        <a href="#" onclick="navigateToFolder('')">
            <i class="fas fa-home"></i>
            الرئيسية
        </a>
    `;
    
    let currentPath = '';
    pathParts.forEach((part, index) => {
        currentPath += part + '/';
        breadcrumbHTML += `
            <span class="separator">/</span>
            <a href="#" onclick="navigateToFolder('${currentPath}')">${part}</a>
        `;
    });
    
    breadcrumb.innerHTML = breadcrumbHTML;
}

// Navigate to folder
window.navigateToFolder = function(folderPath) {
    currentFolder = folderPath;
    selectedFiles = [];
    
    // Filter files by new folder
    filteredFiles = allFiles.filter(file => {
        const filePath = file.path || '';
        return filePath.startsWith(currentFolder);
    });
    
    displayFiles();
    updateSelectionActions();
};

// Handle file click
window.handleFileClick = function(fileId) {
    // Toggle selection on click
    toggleFileSelection(fileId);
};

// Handle file double click
window.handleFileDoubleClick = function(fileId) {
    const file = allFiles.find(f => f.id === fileId);
    if (!file) return;
    
    if (file.type === 'folder') {
        // Navigate to folder
        navigateToFolder(file.path + file.name + '/');
    } else {
        // Preview or download file
        previewFile(fileId);
    }
};

// Toggle file selection
window.toggleFileSelection = function(fileId) {
    const index = selectedFiles.indexOf(fileId);
    if (index > -1) {
        selectedFiles.splice(index, 1);
    } else {
        selectedFiles.push(fileId);
    }
    
    displayFiles();
    updateSelectionActions();
};

// Toggle select all
window.toggleSelectAll = function() {
    const selectAllCheckbox = document.getElementById('selectAllFiles');
    
    if (selectAllCheckbox.checked) {
        selectedFiles = filteredFiles.map(file => file.id);
    } else {
        selectedFiles = [];
    }
    
    displayFiles();
    updateSelectionActions();
};

// Update selection actions
function updateSelectionActions() {
    const selectionActions = document.getElementById('selectionActions');
    const selectedCount = document.getElementById('selectedCount');
    
    if (selectedFiles.length > 0) {
        selectionActions.classList.add('show');
        selectedCount.textContent = selectedFiles.length;
    } else {
        selectionActions.classList.remove('show');
    }
}

// Clear selection
window.clearSelection = function() {
    selectedFiles = [];
    displayFiles();
    updateSelectionActions();
};

// Change view
window.changeView = function(view) {
    currentView = view;
    
    // Update view buttons
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-view="${view}"]`).classList.add('active');
    
    displayFiles();
};

// Search files
window.searchFiles = function() {
    const searchTerm = document.getElementById('fileSearch').value.toLowerCase();
    
    if (searchTerm) {
        filteredFiles = allFiles.filter(file => {
            return file.name.toLowerCase().includes(searchTerm) ||
                   (file.tags && file.tags.some(tag => tag.toLowerCase().includes(searchTerm)));
        });
    } else {
        filteredFiles = allFiles.filter(file => {
            const filePath = file.path || '';
            return filePath.startsWith(currentFolder);
        });
    }
    
    displayFiles();
};

// Sort files
window.sortFiles = function() {
    const sortBy = document.getElementById('sortBy').value;
    
    filteredFiles.sort((a, b) => {
        // Folders first
        if (a.type === 'folder' && b.type !== 'folder') return -1;
        if (b.type === 'folder' && a.type !== 'folder') return 1;
        
        switch (sortBy) {
            case 'name':
                return a.name.localeCompare(b.name, 'ar');
            case 'date':
                const dateA = a.updatedAt || a.createdAt;
                const dateB = b.updatedAt || b.createdAt;
                return dateB.toDate() - dateA.toDate();
            case 'size':
                return (b.size || 0) - (a.size || 0);
            case 'type':
                const extA = getFileExtension(a.name);
                const extB = getFileExtension(b.name);
                return extA.localeCompare(extB);
            default:
                return 0;
        }
    });
    
    displayFiles();
};

// Show upload modal
window.showUploadModal = function() {
    const modal = document.getElementById('uploadModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    // Reset upload state
    document.getElementById('uploadQueue').innerHTML = '';
    document.getElementById('startUpload').disabled = true;
    
    // Load target folders
    loadTargetFolders();
};

// Load target folders for upload
function loadTargetFolders() {
    const select = document.getElementById('targetFolder');
    const folders = allFiles.filter(file => file.type === 'folder');
    
    select.innerHTML = '<option value="">المجلد الحالي</option>';
    
    folders.forEach(folder => {
        const option = document.createElement('option');
        option.value = folder.path + folder.name + '/';
        option.textContent = folder.name;
        select.appendChild(option);
    });
}

// Handle file selection
function handleFileSelection(event) {
    const files = Array.from(event.target.files);
    displaySelectedFiles(files);
}

// Handle drag over
function handleDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('dragover');
}

// Handle drag leave
function handleDragLeave(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('dragover');
}

// Handle file drop
function handleFileDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('dragover');
    
    const files = Array.from(event.dataTransfer.files);
    displaySelectedFiles(files);
}

// Global drag handlers
function handleGlobalDragEnter(event) {
    event.preventDefault();
    dragCounter++;
    if (dragCounter === 1) {
        document.body.classList.add('drag-over');
    }
}

function handleGlobalDragLeave(event) {
    event.preventDefault();
    dragCounter--;
    if (dragCounter === 0) {
        document.body.classList.remove('drag-over');
    }
}

function handleGlobalDragOver(event) {
    event.preventDefault();
}

function handleGlobalDrop(event) {
    event.preventDefault();
    dragCounter = 0;
    document.body.classList.remove('drag-over');
    
    // If not dropped on upload modal, show upload modal first
    if (!document.getElementById('uploadModal').style.display || 
        document.getElementById('uploadModal').style.display === 'none') {
        showUploadModal();
    }
    
    const files = Array.from(event.dataTransfer.files);
    displaySelectedFiles(files);
}

// Display selected files for upload
function displaySelectedFiles(files) {
    const queue = document.getElementById('uploadQueue');
    const startButton = document.getElementById('startUpload');
    
    queue.innerHTML = '';
    
    files.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'upload-item';
        fileItem.innerHTML = `
            <div class="upload-file-icon">
                <i class="${getFileIcon('file', getFileExtension(file.name))}"></i>
            </div>
            <div class="upload-file-info">
                <div class="upload-file-name">${file.name}</div>
                <div class="upload-file-size">${formatFileSize(file.size)}</div>
            </div>
            <div class="upload-progress">
                <div class="upload-progress-bar" style="width: 0%"></div>
            </div>
            <div class="upload-status pending">
                <i class="fas fa-clock"></i>
            </div>
        `;
        
        queue.appendChild(fileItem);
    });
    
    // Store files for upload
    window.selectedUploadFiles = files;
    startButton.disabled = files.length === 0;
}

// Start upload
window.startUpload = async function() {
    if (!window.selectedUploadFiles || window.selectedUploadFiles.length === 0) {
        return;
    }
    
    const targetFolder = document.getElementById('targetFolder').value || currentFolder;
    const makePublic = document.getElementById('makePublic').checked;
    const uploadItems = document.querySelectorAll('.upload-item');
    
    // Disable start button
    document.getElementById('startUpload').disabled = true;
    document.getElementById('startUpload').innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الرفع...';
    
    try {
        for (let i = 0; i < window.selectedUploadFiles.length; i++) {
            const file = window.selectedUploadFiles[i];
            const uploadItem = uploadItems[i];
            const progressBar = uploadItem.querySelector('.upload-progress-bar');
            const statusIcon = uploadItem.querySelector('.upload-status');
            
            // Update status to uploading
            statusIcon.className = 'upload-status uploading';
            statusIcon.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            
            try {
                // Create file path
                const fileName = `${Date.now()}_${file.name}`;
                const filePath = `files/${userData.office}/${targetFolder}${fileName}`;
                const storageRef = ref(window.storage, filePath);
                
                // Upload file with progress
                const uploadTask = uploadBytes(storageRef, file);
                
                // Simulate progress (Firebase doesn't provide real progress for uploadBytes)
                let progress = 0;
                const progressInterval = setInterval(() => {
                    progress += Math.random() * 30;
                    if (progress > 90) progress = 90;
                    progressBar.style.width = `${progress}%`;
                }, 100);
                
                // Wait for upload to complete
                await uploadTask;
                clearInterval(progressInterval);
                progressBar.style.width = '100%';
                
                // Get download URL
                const downloadURL = await getDownloadURL(storageRef);
                
                // Save file metadata to Firestore
                const fileData = {
                    name: file.name,
                    originalName: file.name,
                    size: file.size,
                    type: file.type.startsWith('image/') ? 'image' : 
                          file.type.startsWith('video/') ? 'video' :
                          file.type.startsWith('audio/') ? 'audio' : 'file',
                    mimeType: file.type,
                    path: targetFolder,
                    storagePath: filePath,
                    downloadURL: downloadURL,
                    office: userData.office,
                    ownerId: currentUser.uid,
                    ownerName: userData.name,
                    shared: makePublic,
                    tags: [],
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                };
                
                // Generate thumbnail for images
                if (file.type.startsWith('image/')) {
                    try {
                        const thumbnail = await generateThumbnail(file);
                        if (thumbnail) {
                            fileData.thumbnail = thumbnail;
                        }
                    } catch (error) {
                        console.warn('Could not generate thumbnail:', error);
                    }
                }
                
                await addDoc(collection(window.db, 'files'), fileData);
                
                // Update status to completed
                statusIcon.className = 'upload-status completed';
                statusIcon.innerHTML = '<i class="fas fa-check"></i>';
                
            } catch (error) {
                console.error('Error uploading file:', error);
                
                // Update status to error
                statusIcon.className = 'upload-status error';
                statusIcon.innerHTML = '<i class="fas fa-times"></i>';
            }
        }
        
        // Refresh files list
        await loadFilesData();
        
        showAlert('تم رفع الملفات بنجاح', 'success');
        closeModal('uploadModal');
        
    } catch (error) {
        console.error('Upload error:', error);
        showAlert('حدث خطأ أثناء رفع الملفات', 'danger');
    } finally {
        // Reset upload button
        document.getElementById('startUpload').innerHTML = '<i class="fas fa-upload"></i> بدء الرفع';
        document.getElementById('startUpload').disabled = false;
    }
};

// Generate thumbnail for image
function generateThumbnail(file) {
    return new Promise((resolve) => {
        if (!file.type.startsWith('image/')) {
            resolve(null);
            return;
        }
        
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        img.onload = function() {
            const maxSize = 150;
            let { width, height } = img;
            
            if (width > height) {
                if (width > maxSize) {
                    height = (height * maxSize) / width;
                    width = maxSize;
                }
            } else {
                if (height > maxSize) {
                    width = (width * maxSize) / height;
                    height = maxSize;
                }
            }
            
            canvas.width = width;
            canvas.height = height;
            
            ctx.drawImage(img, 0, 0, width, height);
            
            canvas.toBlob((blob) => {
                if (blob) {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.readAsDataURL(blob);
                } else {
                    resolve(null);
                }
            }, 'image/jpeg', 0.8);
        };
        
        img.onerror = () => resolve(null);
        img.src = URL.createObjectURL(file);
    });
}

// Create folder
window.createFolder = function() {
    const folderName = prompt('اسم المجلد الجديد:');
    if (!folderName || !folderName.trim()) {
        return;
    }
    
    createFolderInFirestore(folderName.trim());
};

// Create folder in Firestore
async function createFolderInFirestore(folderName) {
    try {
        const folderData = {
            name: folderName,
            type: 'folder',
            path: currentFolder,
            office: userData.office,
            ownerId: currentUser.uid,
            ownerName: userData.name,
            shared: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };
        
        await addDoc(collection(window.db, 'files'), folderData);
        
        showAlert('تم إنشاء المجلد بنجاح', 'success');
        await loadFilesData();
        
    } catch (error) {
        console.error('Error creating folder:', error);
        showAlert('حدث خطأ أثناء إنشاء المجلد', 'danger');
    }
}

// Handle context menu
function handleContextMenu(event) {
    const fileItem = event.target.closest('.file-item, tr[data-file-id]');
    if (!fileItem) return;
    
    event.preventDefault();
    
    const fileId = fileItem.getAttribute('data-file-id');
    contextMenuTarget = fileId;
    
    const contextMenu = document.getElementById('contextMenu');
    contextMenu.style.display = 'block';
    contextMenu.style.left = `${event.pageX}px`;
    contextMenu.style.top = `${event.pageY}px`;
}

// Hide context menu
function hideContextMenu() {
    const contextMenu = document.getElementById('contextMenu');
    contextMenu.style.display = 'none';
    contextMenuTarget = null;
}

// Download file
window.downloadFile = function(fileId = contextMenuTarget) {
    const file = allFiles.find(f => f.id === fileId);
    if (!file || file.type === 'folder') return;
    
    if (file.downloadURL) {
        const link = document.createElement('a');
        link.href = file.downloadURL;
        link.download = file.name;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } else {
        showAlert('رابط التحميل غير متوفر', 'warning');
    }
    
    hideContextMenu();
};

// Preview file
window.previewFile = function(fileId) {
    const file = allFiles.find(f => f.id === fileId);
    if (!file || file.type === 'folder') return;
    
    const modal = document.getElementById('previewModal');
    const title = document.getElementById('previewTitle');
    const container = document.getElementById('previewContainer');
    
    title.textContent = file.name;
    window.currentPreviewFile = file;
    
    // Generate preview based on file type
    let previewHTML = '';
    
    if (file.type === 'image' || file.mimeType?.startsWith('image/')) {
        previewHTML = `<img src="${file.downloadURL}" alt="${file.name}" style="max-width: 100%; max-height: 400px;">`;
    } else if (file.type === 'video' || file.mimeType?.startsWith('video/')) {
        previewHTML = `<video controls style="max-width: 100%; max-height: 400px;">
                          <source src="${file.downloadURL}" type="${file.mimeType}">
                          المتصفح لا يدعم تشغيل الفيديو
                       </video>`;
    } else if (file.type === 'audio' || file.mimeType?.startsWith('audio/')) {
        previewHTML = `<audio controls style="width: 100%; max-width: 400px;">
                          <source src="${file.downloadURL}" type="${file.mimeType}">
                          المتصفح لا يدعم تشغيل الصوت
                       </audio>`;
    } else if (file.mimeType === 'application/pdf') {
        previewHTML = `<iframe src="${file.downloadURL}" style="width: 100%; height: 400px; border: none;"></iframe>`;
    } else if (file.mimeType?.startsWith('text/')) {
        // For text files, we would need to fetch and display content
        previewHTML = `<div class="preview-error">
                          <i class="fas fa-file-alt"></i>
                          <p>معاينة الملفات النصية غير متوفرة حالياً</p>
                          <button class="btn btn-primary" onclick="downloadCurrentFile()">تحميل الملف</button>
                       </div>`;
    } else {
        previewHTML = `<div class="preview-error">
                          <i class="fas fa-file"></i>
                          <p>معاينة هذا النوع من الملفات غير متوفرة</p>
                          <button class="btn btn-primary" onclick="downloadCurrentFile()">تحميل الملف</button>
                       </div>`;
    }
    
    container.innerHTML = previewHTML;
    
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
};

// Download current preview file
window.downloadCurrentFile = function() {
    if (window.currentPreviewFile) {
        downloadFile(window.currentPreviewFile.id);
    }
};

// Keyboard shortcuts
function handleKeyboardShortcuts(event) {
    if (event.ctrlKey || event.metaKey) {
        switch (event.key) {
            case 'a':
                event.preventDefault();
                // Select all files
                selectedFiles = filteredFiles.map(file => file.id);
                displayFiles();
                updateSelectionActions();
                break;
            case 'u':
                event.preventDefault();
                showUploadModal();
                break;
        }
    }
    
    if (event.key === 'Delete' && selectedFiles.length > 0) {
        bulkDelete();
    }
    
    if (event.key === 'Escape') {
        clearSelection();
        hideContextMenu();
    }
}

// Utility functions
function getFileExtension(filename) {
    return filename.split('.').pop().toLowerCase();
}

function getFileIcon(fileType, extension) {
    if (fileType === 'folder') {
        return 'fas fa-folder';
    }
    
    return fileTypeIcons[extension] || fileTypeIcons.default;
}

function getFileIconClass(fileType, extension) {
    if (fileType === 'folder') return 'folder';
    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'].includes(extension)) return 'image';
    if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv'].includes(extension)) return 'video';
    if (['mp3', 'wav', 'flac', 'aac', 'ogg', 'wma'].includes(extension)) return 'audio';
    if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf'].includes(extension)) return 'document';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(extension)) return 'archive';
    return 'file';
}

function getFileTypeLabel(fileType, extension) {
    if (fileType === 'folder') return 'مجلد';
    return extension.toUpperCase();
}

function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(timestamp) {
    if (!timestamp) return '-';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function showLoadingState() {
    const container = document.getElementById('filesGrid');
    container.innerHTML = '<div class="loading-files"><div class="spinner"></div></div>';
}

function hideLoadingState() {
    // Loading state will be replaced by actual files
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

// Close modal
window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
};

// Placeholder functions for future implementation
window.shareFile = function(fileId = contextMenuTarget) {
    showAlert('سيتم إضافة ميزة المشاركة قريباً', 'info');
    hideContextMenu();
};

window.renameFile = function(fileId = contextMenuTarget) {
    const file = allFiles.find(f => f.id === fileId);
    if (!file) return;
    
    const newName = prompt('الاسم الجديد:', file.name);
    if (newName && newName.trim() && newName !== file.name) {
        // This would update the file name in Firestore
        showAlert('سيتم إضافة ميزة إعادة التسمية قريباً', 'info');
    }
    
    hideContextMenu();
};

window.moveFile = function(fileId = contextMenuTarget) {
    showAlert('سيتم إضافة ميزة النقل قريباً', 'info');
    hideContextMenu();
};

window.copyFile = function(fileId = contextMenuTarget) {
    showAlert('سيتم إضافة ميزة النسخ قريباً', 'info');
    hideContextMenu();
};

window.deleteFile = function(fileId = contextMenuTarget) {
    const file = allFiles.find(f => f.id === fileId);
    if (!file) return;
    
    if (confirm(`هل أنت متأكد من حذف "${file.name}"؟`)) {
        // This would delete the file from Storage and Firestore
        showAlert('سيتم إضافة ميزة الحذف قريباً', 'info');
    }
    
    hideContextMenu();
};

// Bulk operations
window.bulkDownload = function() {
    showAlert('سيتم إضافة ميزة التحميل الجماعي قريباً', 'info');
};

window.bulkShare = function() {
    showAlert('سيتم إضافة ميزة المشاركة الجماعية قريباً', 'info');
};

window.bulkMove = function() {
    showAlert('سيتم إضافة ميزة النقل الجماعي قريباً', 'info');
};

window.bulkDelete = function() {
    if (selectedFiles.length === 0) return;
    
    if (confirm(`هل أنت متأكد من حذف ${selectedFiles.length} ملف؟`)) {
        showAlert('سيتم إضافة ميزة الحذف الجماعي قريباً', 'info');
    }
};