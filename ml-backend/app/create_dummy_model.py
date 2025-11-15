from sklearn.linear_model import LogisticRegression
import joblib
import os

MODEL_PATH = os.path.join("..", "models", "audio_model.pkl")
MODEL_PATH = os.path.abspath(MODEL_PATH)

model = LogisticRegression()
joblib.dump(model, MODEL_PATH)

print("Dummy model saved at:", MODEL_PATH)
