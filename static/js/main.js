/**
 * Main JavaScript file for M-Pox Detection Web UI
 * Handles image upload, camera capture, and API integration
 */

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const imagePreview = document.getElementById('imagePreview');
const videoPreview = document.getElementById('videoPreview');
const canvasCapture = document.getElementById('canvasCapture');
const startCameraBtn = document.getElementById('startCameraBtn');
const captureBtn = document.getElementById('captureBtn');
const stopCameraBtn = document.getElementById('stopCameraBtn');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('errorMessage');
const resultsSection = document.getElementById('resultsSection');

// State variables
let stream = null;
let currentImageFile = null;

// ==================== Image Upload Functionality ====================

// File input change handler
fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
});

// Click anywhere in upload area (including Browse button) to open file picker
uploadArea.addEventListener('click', (e) => {
    if (e.target === fileInput) return;
    e.preventDefault();
    fileInput.click();
});

// Drag and drop handlers
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    
    const file = e.dataTransfer.files[0];
    if (file) {
        pulse(uploadArea);
        handleFile(file);
    }
});

// Handle file selection
function handleFile(file) {
    // Validate file type
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file.');
        return;
    }
    
    // Validate file size (16MB max)
    const maxSize = 16 * 1024 * 1024; // 16MB
    if (file.size > maxSize) {
        showError('File size exceeds 16MB limit. Please choose a smaller image.');
        return;
    }
    
    currentImageFile = file;
    
    // Display preview
    const reader = new FileReader();
    reader.onload = (e) => {
        imagePreview.src = e.target.result;
        imagePreview.classList.add('active');
        resultsSection.classList.remove('active');
        errorMessage.classList.remove('active');
        pulse(imagePreview);
    };
    reader.readAsDataURL(file);
    
    // Automatically predict
    predictImage(file);
}

// ==================== Camera Functionality ====================

// Start camera
startCameraBtn.addEventListener('click', async () => {
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { 
                facingMode: 'environment', // Use back camera on mobile
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }
        });
        
        videoPreview.srcObject = stream;
        videoPreview.classList.add('active');
        
        startCameraBtn.disabled = true;
        captureBtn.disabled = false;
        stopCameraBtn.disabled = false;
        
        hideError();
    } catch (error) {
        console.error('Error accessing camera:', error);
        showError('Could not access camera. Please ensure camera permissions are granted.');
    }
});

// Capture photo
captureBtn.addEventListener('click', () => {
    if (!stream) return;
    
    // Set canvas dimensions to match video
    canvasCapture.width = videoPreview.videoWidth;
    canvasCapture.height = videoPreview.videoHeight;
    
    // Draw video frame to canvas
    const ctx = canvasCapture.getContext('2d');
    ctx.drawImage(videoPreview, 0, 0);
    
    // Convert canvas to blob
    canvasCapture.toBlob((blob) => {
        if (blob) {
            // Create a File object from blob
            const file = new File([blob], 'capture.jpg', { type: 'image/jpeg' });
            currentImageFile = file;
            
            // Display preview
            imagePreview.src = canvasCapture.toDataURL();
            imagePreview.classList.add('active');
            resultsSection.classList.remove('active');
            
            // Predict
            predictImage(file);
        }
    }, 'image/jpeg', 0.95);
});

// Stop camera
stopCameraBtn.addEventListener('click', () => {
    stopCamera();
});

function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
    
    videoPreview.srcObject = null;
    videoPreview.classList.remove('active');
    
    startCameraBtn.disabled = false;
    captureBtn.disabled = true;
    stopCameraBtn.disabled = true;
}

// ==================== API Integration ====================

async function predictImage(file) {
    // Show loading state
    loading.classList.add('active');
    resultsSection.classList.remove('active');
    errorMessage.classList.remove('active');
    document.body.classList.add('is-loading');
    
    try {
        // Create FormData
        const formData = new FormData();
        formData.append('image', file);
        
        // Send prediction request
        const response = await fetch('/predict', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        // Hide loading
        loading.classList.remove('active');
        document.body.classList.remove('is-loading');
        
        if (!response.ok) {
            throw new Error(data.error || 'Prediction failed');
        }
        
        if (data.success) {
            displayResults(data);
        } else {
            throw new Error(data.error || 'Unknown error occurred');
        }
        
    } catch (error) {
        console.error('Prediction error:', error);
        loading.classList.remove('active');
        document.body.classList.remove('is-loading');
        showError(error.message || 'Failed to analyze image. Please try again.');
    }
}

function displayResults(data) {
    const {
        predicted_class,
        confidence_percentage,
        probabilities
    } = data;
    
    // Update result title
    const resultTitle = document.getElementById('resultTitle');
    resultTitle.textContent = predicted_class;
    resultTitle.className = `result-title ${predicted_class.toLowerCase().replace(' ', '-')}`;
    
    // Update confidence score
    document.getElementById('confidenceScore').textContent = 
        `Confidence: ${confidence_percentage}%`;
    
    // Update progress bar
    const progressFill = document.getElementById('progressFill');
    progressFill.style.width = `${confidence_percentage}%`;
    progressFill.textContent = `${confidence_percentage}%`;
    progressFill.className = `progress-fill ${predicted_class.toLowerCase().replace(' ', '-')}`;
    
    // Update confidence percentage label
    document.getElementById('confidencePercentage').textContent = `${confidence_percentage}%`;
    
    // Update probability breakdown
    document.getElementById('mpoxProbability').querySelector('.probability-value').textContent = 
        `${probabilities.Mpox}%`;
    
    document.getElementById('nonMpoxProbability').querySelector('.probability-value').textContent = 
        `${probabilities['Non Mpox']}%`;
    
    // Add class to probability items for styling
    const mpoxItem = document.getElementById('mpoxProbability');
    const nonMpoxItem = document.getElementById('nonMpoxProbability');
    
    mpoxItem.classList.remove('mpox', 'non-mpox');
    nonMpoxItem.classList.remove('mpox', 'non-mpox');
    
    if (predicted_class === 'Mpox') {
        mpoxItem.classList.add('mpox');
    } else {
        nonMpoxItem.classList.add('non-mpox');
    }
    
    // Show results section
    resultsSection.classList.add('active');
    pulse(resultsSection);
    
    // Scroll to results
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ==================== Error Handling ====================

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('active');
    loading.classList.remove('active');
}

function hideError() {
    errorMessage.classList.remove('active');
}

// ==================== Micro-interactions ====================

function pulse(el) {
    if (!el) return;
    el.classList.remove('ui-pulse');
    // Force reflow to restart animation
    void el.offsetWidth;
    el.classList.add('ui-pulse');
    window.setTimeout(() => el.classList.remove('ui-pulse'), 420);
}

// ==================== Cleanup on page unload ====================

window.addEventListener('beforeunload', () => {
    stopCamera();
});
