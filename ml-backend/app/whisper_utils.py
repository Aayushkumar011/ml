import os
os.environ["PATH"] += os.pathsep + "C:/ffmpeg/bin"

import whisper

MODEL_NAME = "tiny"
model = None

def load_model():
    global model
    if model is None:
        model = whisper.load_model("tiny")
    return model

def transcribe_audio(filepath: str):
    model = load_model()
    result = model.transcribe(filepath)
    return result["text"]
