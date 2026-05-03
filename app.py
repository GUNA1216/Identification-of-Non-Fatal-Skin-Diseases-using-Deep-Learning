"""
Flask backend server for M-Pox detection web application.
"""
from flask import Flask, request, jsonify, render_template, send_from_directory
from flask_cors import CORS
import cv2
import numpy as np
from werkzeug.utils import secure_filename
import os
from model_utils import predict, load_model

app = Flask(__name__)
CORS(app)  # Enable CORS for file uploads

# Configuration
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp'}
MAX_FILE_SIZE = 16 * 1024 * 1024  # 16MB max file size

# Create uploads directory if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Load model at startup
try:
    load_model()
    print("Model loaded successfully at startup")
except Exception as e:
    print(f"Warning: Could not load model at startup: {e}")
    print("Model will be loaded on first prediction request")

def allowed_file(filename):
    """Check if file extension is allowed."""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def index():
    """Serve the main HTML page."""
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict_endpoint():
    """
    Handle image upload and return prediction results.
    Accepts multipart/form-data with 'image' field.
    """
    try:
        # Check if file is present in request
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400
        
        file = request.files['image']
        
        # Check if file is selected
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        # Validate file extension
        if not allowed_file(file.filename):
            return jsonify({
                'error': f'Invalid file type. Allowed types: {", ".join(ALLOWED_EXTENSIONS)}'
            }), 400
        
        # Read image from file stream
        file_bytes = file.read()
        
        # Check file size
        if len(file_bytes) > MAX_FILE_SIZE:
            return jsonify({
                'error': f'File too large. Maximum size: {MAX_FILE_SIZE / (1024*1024):.1f}MB'
            }), 400
        
        # Convert bytes to numpy array
        nparr = np.frombuffer(file_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if img is None:
            return jsonify({'error': 'Could not decode image. Please ensure it is a valid image file.'}), 400
        
        # Make prediction
        result = predict(image_array=img)
        
        # Format response
        response = {
            'success': True,
            'predicted_class': result['predicted_class'],
            'confidence': result['confidence'],
            'confidence_percentage': round(result['confidence'] * 100, 2),
            'probabilities': {
                'Mpox': round(result['probabilities']['Mpox'] * 100, 2),
                'Non Mpox': round(result['probabilities']['Non Mpox'] * 100, 2)
            }
        }
        
        return jsonify(response), 200
        
    except Exception as e:
        print(f"Error during prediction: {str(e)}")
        return jsonify({
            'error': f'Prediction failed: {str(e)}'
        }), 500

@app.errorhandler(413)
def request_entity_too_large(error):
    """Handle file too large error."""
    return jsonify({'error': 'File too large'}), 413

@app.errorhandler(500)
def internal_error(error):
    """Handle internal server errors."""
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
