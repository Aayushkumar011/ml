from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import shutil
from difflib import SequenceMatcher
from app.whisper_utils import transcribe_audio

app = FastAPI(title="Whisper Speech Recognition API")

# Directory to store uploaded audio
UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# CORS (required for React)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Similarity scoring
def score_similarity(a: str, b: str) -> float:
    return round(SequenceMatcher(None, a.lower().strip(), b.lower().strip()).ratio() * 100, 2)


@app.get("/")
def home():
    return {"message": "Whisper backend is running!"}


# ONLY TRANSCRIBE
@app.post("/transcribe")
async def transcribe_audio_api(file: UploadFile = File(...)):
    # Always save audio with a consistent name & extension
    temp_path = UPLOAD_DIR / "audio_input.webm"

    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        text = transcribe_audio(str(temp_path))
    except Exception as e:
        return {"error": str(e)}

    temp_path.unlink(missing_ok=True)
    return {"text": text}


# TRANSCRIBE + SCORE (used by frontend)
@app.post("/transcribe_and_score")
async def transcribe_and_score_api(
    file: UploadFile = File(...),
    target: str = ""
):
    temp_path = UPLOAD_DIR / "audio_input.webm"

    # Save file
    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Run Whisper
    try:
        user_text = transcribe_audio(str(temp_path))
    except Exception as e:
        return {"error": f"Whisper failed: {str(e)}"}

    temp_path.unlink(missing_ok=True)

    score = score_similarity(user_text, target)

    return {
        "user_text": user_text,
        "target_text": target,
        "score": score
    }
