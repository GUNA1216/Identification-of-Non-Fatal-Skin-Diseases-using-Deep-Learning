"""
Model utilities for M-Pox detection.
Handles model loading and image preprocessing.
"""
import cv2
import numpy as np
from tensorflow import keras
import os

# Global variable to store the loaded model
_model = None

def load_model(model_path='M Pox final code.keras'):
    """
    Load the Keras model once at startup (singleton pattern).
    
    Args:
        model_path: Path to the Keras model file
        
    Returns:
        Loaded Keras model
    """
    global _model
    if _model is None:
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model file not found: {model_path}")
        _model = keras.models.load_model(model_path)
        print(f"Model loaded successfully from {model_path}")
    return _model

def preprocess_image(image_path=None, image_array=None):
    """
    Preprocess image for model prediction.
    
    Args:
        image_path: Path to image file (optional)
        image_array: Image array from cv2.imread (optional)
        
    Returns:
        Preprocessed image array ready for prediction
    """
    if image_path:
        img = cv2.imread(image_path)
    elif image_array is not None:
        img = image_array
    else:
        raise ValueError("Either image_path or image_array must be provided")
    
    if img is None:
        raise ValueError("Could not read image")
    
    # Resize to (224, 224) as required by model
    img = cv2.resize(img, (224, 224))
    
    # Keep BGR format and 0-255 range - matches training/test code exactly
    # (No BGR->RGB conversion, no normalization)
    return img

def predict(image_path=None, image_array=None):
    """
    Make prediction on preprocessed image.
    
    Args:
        image_path: Path to image file (optional)
        image_array: Image array from cv2.imread (optional)
        
    Returns:
        Dictionary with prediction results:
        - predicted_class: 'Mpox' or 'Non Mpox'
        - confidence: Confidence score (0-1)
        - probabilities: Dictionary with probabilities for both classes
    """
    # Load model if not already loaded
    model = load_model()
    
    # Preprocess image
    img = preprocess_image(image_path=image_path, image_array=image_array)
    
    # Expand dimensions for batch: (224, 224, 3) -> (1, 224, 224, 3)
    img_batch = np.expand_dims(img, axis=0)
    
    # Make prediction
    predictions = model.predict(img_batch, verbose=0)
    
    # Class names
    class_names = ['Mpox', 'Non Mpox']
    
    # Get predicted class index
    predicted_idx = np.argmax(predictions[0])
    predicted_class = class_names[predicted_idx]
    confidence = float(predictions[0][predicted_idx])
    
    # Create probabilities dictionary
    probabilities = {
        class_names[i]: float(prob) 
        for i, prob in enumerate(predictions[0])
    }
    
    return {
        'predicted_class': predicted_class,
        'confidence': confidence,
        'probabilities': probabilities
    }
