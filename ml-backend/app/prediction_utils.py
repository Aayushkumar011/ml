import joblib
import numpy as np

# Load trained model
model = joblib.load("models/audio_model.pkl")

def predict_sentence(mfcc_features):
    mfcc_features = np.array(mfcc_features).reshape(1, -1)
    prediction = model.predict(mfcc_features)[0]
    return prediction
