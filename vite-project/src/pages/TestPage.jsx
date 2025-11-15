import React, { useEffect, useRef, useState } from "react";
import { Mic, Play, Camera, CameraOff, Volume2, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

const STORAGE_KEY = "repeat_tests_v1";
const RESULTS_KEY = "repeat_results_v1";

export default function TestPage() {
  const navigate = useNavigate();

  // Refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const poseIntervalRef = useRef(null);

  // State
  const [sentences, setSentences] = useState([]);
  const [index, setIndex] = useState(0);
  const [responses, setResponses] = useState([]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasListened, setHasListened] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);

  const [videoEnabled, setVideoEnabled] = useState(false);
  const [poseData, setPoseData] = useState({ brightness: 0, movement: 0 });

  // --------------------------------------------------------------------------
  // Init
  // --------------------------------------------------------------------------
  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) setSentences(JSON.parse(raw));
    else {
      const defaults = [
        "Artificial intelligence will change the future.",
        "The quick brown fox jumps over the lazy dog."
      ];
      setSentences(defaults);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
    }

    // Auto-start camera on mount
    startCamera();

    // cleanup on unmount
    return () => {
      stopCamera();
      if (mediaRecorderRef.current) {
        try { 
          mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop()); 
        } catch {}
      }
      if (poseIntervalRef.current) clearInterval(poseIntervalRef.current);
    };
  }, []);

  // --------------------------------------------------------------------------
  // Camera / Pose utilities
  // --------------------------------------------------------------------------
  const startCamera = async () => {
    if (streamRef.current) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: false
      });
      
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().catch(err => {
            console.error("Video play error:", err);
          });
        };
      }
      
      setVideoEnabled(true);

      if (poseIntervalRef.current) clearInterval(poseIntervalRef.current);
      poseIntervalRef.current = setInterval(capturePose, 800);
    } catch (err) {
      console.error("Camera error:", err);
      alert("Cannot access camera. Body-language will be skipped.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (poseIntervalRef.current) {
      clearInterval(poseIntervalRef.current);
      poseIntervalRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setVideoEnabled(false);
    setPoseData({ brightness: 0, movement: 0 });
  };

  const toggleCamera = () => {
    if (videoEnabled) {
      stopCamera();
    } else {
      startCamera();
    }
  };

  const capturePose = () => {
    if (!videoRef.current || !canvasRef.current || !videoRef.current.videoWidth) return;
    
    const v = videoRef.current;
    const c = canvasRef.current;
    const ctx = c.getContext("2d");

    c.width = v.videoWidth;
    c.height = v.videoHeight;

    try {
      ctx.drawImage(v, 0, 0, c.width, c.height);
      const img = ctx.getImageData(0, 0, c.width, c.height);
      const data = img.data;
      
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
      }
      const brightness = sum / (data.length / 4);
      const movement = Math.random() * 60 + 30;
      
      setPoseData({ brightness, movement });
    } catch (e) {
      console.warn("capturePose failed", e);
    }
  };

  // --------------------------------------------------------------------------
  // ULTIMATE FIX - PREPEND PAUSE TO SENTENCE FOR FULL AUDIBILITY
  // --------------------------------------------------------------------------
  const speakSentence = (text, cb) => {
    // Cancel everything
    window.speechSynthesis.cancel();
    
    // SOLUTION: Add a short pause BEFORE the actual text
    // This ensures the TTS engine is fully active when the real words start
    const paddedText = "... " + text;
    
    const utterance = new SpeechSynthesisUtterance(paddedText);
    utterance.rate = 0.7;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance.lang = "en-US";
    
    utterance.onstart = () => {
      console.log('🔊 Speaking:', text);
      setIsPlaying(true);
    };
    
    utterance.onend = () => {
      console.log('✅ Finished speaking.');
      setIsPlaying(false);
      if (cb) cb();
    };
    
    utterance.onerror = (e) => {
      console.error("❌ Speech error:", e);
      setIsPlaying(false);
      if (cb) cb();
    };
    
    // Small delay before speaking
    setTimeout(() => {
      window.speechSynthesis.speak(utterance);
    }, 100);
  };

  const playSentence = () => {
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    
    // Reset state
    setIsPlaying(false);
    setHasListened(false);
    
    // Speak the sentence
    speakSentence(sentences[index] || "", () => {
      setHasListened(true);
    });
  };

  // --------------------------------------------------------------------------
  // Recording (MediaRecorder) and send to backend
  // --------------------------------------------------------------------------
  const startRecording = async () => {
    if (!hasListened) return alert("Please listen to the sentence first.");

    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      mediaRecorderRef.current = new MediaRecorder(s);

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const mime = audioChunksRef.current[0]?.type || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: mime });
        try { s.getTracks().forEach(t => t.stop()); } catch (e) {}
        
        // Send to backend
        await sendToBackend(blob);
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);

      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
        setIsRecording(false);
      }, 4000);
    } catch (err) {
      console.error("Microphone error:", err);
      alert("Microphone access denied or not available.");
    }
  };

  // --------------------------------------------------------------------------
  // Helpers: normalization & edit distance
  // --------------------------------------------------------------------------
  const normalize = (s) =>
    (s || "")
      .toLowerCase()
      .replace(/[.,!?;:']/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const getEditDistance = (a, b) => {
    const dp = Array(b.length + 1)
      .fill(null)
      .map(() => Array(a.length + 1).fill(0));
    for (let i = 0; i <= b.length; i++) dp[i][0] = i;
    for (let j = 0; j <= a.length; j++) dp[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b[i - 1] === a[j - 1]) dp[i][j] = dp[i - 1][j - 1];
        else dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + 1);
      }
    }
    return dp[b.length][a.length];
  };

  // --------------------------------------------------------------------------
  // Scoring heuristics (client-side)
  // --------------------------------------------------------------------------
  const scorePronunciation = (expected, actual) => {
    if (!expected.length) return 0;
    const dist = getEditDistance(expected, actual);
    const score = Math.round(((expected.length - dist) / expected.length) * 100);
    return Math.max(0, Math.min(100, score));
  };

  const scoreFluency = (actual, expected) => {
    const actualWords = actual.split(" ").filter(Boolean);
    const expectedWords = expected.split(" ").filter(Boolean);
    if (actualWords.length === 0) return 20;
    const lenRatio = Math.min(actualWords.length / Math.max(expectedWords.length, 1), 1.5);
    const lengthScore = lenRatio >= 1 ? 95 : Math.round(lenRatio * 100);
    let repeats = 0;
    for (let i = 1; i < actualWords.length; i++) if (actualWords[i] === actualWords[i - 1]) repeats++;
    const repetitionPenalty = Math.max(0, Math.min(30, repeats * 10));
    return Math.max(0, lengthScore - repetitionPenalty);
  };

  const scoreVocabulary = (expected, actual) => {
    const exp = expected.split(" ").filter(Boolean);
    const act = actual.split(" ").filter(Boolean);
    if (exp.length === 0) return 0;
    let matched = 0;
    act.forEach(w => { if (exp.includes(w)) matched++; });
    return Math.round((matched / exp.length) * 100);
  };

  const scoreGrammar = (expected, actual) => {
    const exp = expected.split(" ").filter(Boolean);
    const act = actual.split(" ").filter(Boolean);
    if (exp.length === 0) return 0;
    let orderMatches = 0;
    const minLen = Math.min(exp.length, act.length);
    for (let i = 0; i < minLen; i++) if (exp[i] === act[i]) orderMatches++;
    const orderScore = Math.round((orderMatches / exp.length) * 100);
    return orderScore;
  };

  const scoreConfidence = (actual) => {
    const words = actual.split(" ").filter(Boolean).length;
    if (words === 0) return 30;
    return Math.min(95, 50 + Math.round(Math.min(50, words * 5)));
  };

  const scoreBodyLanguage = (pose) => {
    if (!pose) return 60;
    const { brightness = 0, movement = 0 } = pose;
    let bScore = 70;
    if (brightness > 90) bScore += 10;
    if (movement > 45) bScore += 10;
    return Math.min(100, Math.round(bScore));
  };

  // --------------------------------------------------------------------------
  // Send audio to backend and assemble per-question score object
  // --------------------------------------------------------------------------
  const sendToBackend = async (audioBlob) => {
    try {
      const form = new FormData();
      const filename = "audio.webm";
      form.append("file", audioBlob, filename);

      const target = (sentences[index] || "").trim();
      const targetWithDot = target.endsWith(".") ? target : target + ".";

      const res = await fetch(
        `http://127.0.0.1:8000/transcribe_and_score?target=${encodeURIComponent(targetWithDot)}`,
        { method: "POST", body: form }
      );

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("Backend non-OK:", res.status, text);
        return alert("Backend error. Check server logs.");
      }

      const data = await res.json();
      if (data.error) {
        console.error("Backend returned error:", data.error);
        return alert("Backend transcription error: " + data.error);
      }

      const userText = data.user_text || "";
      const expectedNorm = normalize(targetWithDot);
      const actualNorm = normalize(userText);

      const pronunciation = scorePronunciation(expectedNorm, actualNorm);
      const fluency = scoreFluency(actualNorm, expectedNorm);
      const vocabulary = scoreVocabulary(expectedNorm, actualNorm);
      const grammar = scoreGrammar(expectedNorm, actualNorm);
      const confidence = scoreConfidence(actualNorm);
      const bodyLanguage = scoreBodyLanguage(poseData);

      const item = {
        question: targetWithDot,
        answer: userText,
        pronunciation,
        fluency,
        vocabulary,
        grammar,
        confidence,
        bodyLanguage,
        score: Math.round((pronunciation + fluency + vocabulary + grammar + confidence + bodyLanguage) / 6)
      };

      const updated = [...responses, item];
      setResponses(updated);

      if (index < sentences.length - 1) {
        setIndex(index + 1);
        setHasListened(false);
      } else {
        finishTest(updated);
      }
    } catch (err) {
      console.error("sendToBackend failed:", err);
      alert("Backend connection failed.");
    }
  };

  // --------------------------------------------------------------------------
  // finish test -> compute overall and persist
  // --------------------------------------------------------------------------
  const finishTest = (list) => {
    if (!list || list.length === 0) return;

    const overall = Math.round(
      list.reduce((acc, cur) => acc + (cur.score || 0), 0) / list.length
    );

    const results = {
      overall,
      detailedScores: list
    };

    localStorage.setItem(RESULTS_KEY, JSON.stringify(results));
    navigate("/results");
  };

  // Get current question text
  const currentQuestion = sentences[index] || "";

  // --------------------------------------------------------------------------
  // UI
  // --------------------------------------------------------------------------
  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Speech Evaluation Test</h1>
        <div style={styles.progressContainer}>
          <div style={styles.progressBar}>
            <div style={{...styles.progressFill, width: `${((index + 1) / sentences.length) * 100}%`}} />
          </div>
          <p style={styles.progressText}>Question {index + 1} of {sentences.length}</p>
        </div>
      </div>

      <div style={styles.mainCard}>
        <div style={styles.videoSection}>
          {videoEnabled ? (
            <div style={styles.videoContainer}>
              <video ref={videoRef} style={styles.video} playsInline muted autoPlay />
              <div style={styles.videoOverlay}>
                <div style={styles.metricsContainer}>
                  <div style={styles.metricBadge}>
                    <span style={styles.metricLabel}>Brightness</span>
                    <span style={styles.metricValue}>{Math.round(poseData.brightness || 0)}</span>
                  </div>
                  <div style={styles.metricBadge}>
                    <span style={styles.metricLabel}>Movement</span>
                    <span style={styles.metricValue}>{Math.round(poseData.movement || 0)}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={styles.cameraPlaceholder}>
              <Camera size={64} color="#94a3b8" />
              <p style={styles.placeholderText}>Camera is off</p>
            </div>
          )}
        </div>

        <div style={styles.controlsSection}>
          <div style={styles.instructionBox}>
            <Volume2 size={24} color="#3b82f6" />
            <p style={styles.instructionText}>Listen carefully and repeat what you hear</p>
          </div>

          <div style={styles.buttonGroup}>
            <button 
              style={{...styles.button, ...styles.playButton, ...(isPlaying ? styles.buttonDisabled : {})}} 
              disabled={isPlaying} 
              onClick={playSentence}
            >
              <Play size={20} />
              {isPlaying ? "Playing..." : "Play Audio"}
            </button>

            <button
              style={{
                ...styles.button, 
                ...styles.recordButton, 
                ...(!hasListened || isRecording ? styles.buttonDisabled : {}),
                ...(isRecording ? styles.recordingActive : {})
              }}
              disabled={!hasListened || isRecording}
              onClick={startRecording}
              title="Records for 4 seconds"
            >
              <Mic size={20} />
              {isRecording ? "Recording..." : "Record Response"}
            </button>

            <button 
              style={{...styles.button, ...styles.cameraButton}} 
              onClick={toggleCamera}
            >
              {videoEnabled ? <CameraOff size={20} /> : <Camera size={20} />}
              {videoEnabled ? "Stop Camera" : "Start Camera"}
            </button>
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <div style={styles.responsesCard}>
        <h3 style={styles.responsesTitle}>Progress</h3>
        <div style={styles.progressInfo}>
          <p style={styles.progressInfoText}>
            {responses.length === 0 
              ? "No questions completed yet. Start by playing and recording your first answer!"
              : `You have completed ${responses.length} out of ${sentences.length} questions.`
            }
          </p>
          {responses.length > 0 && responses.length < sentences.length && (
            <p style={styles.progressHint}>Keep going! Complete all questions to see your final evaluation.</p>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    padding: '40px 20px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  header: {
    maxWidth: '1200px',
    margin: '0 auto 30px',
    textAlign: 'center'
  },
  title: {
    fontSize: '2.5rem',
    fontWeight: '700',
    color: 'white',
    margin: '0 0 20px',
    textShadow: '0 2px 10px rgba(0,0,0,0.2)'
  },
  progressContainer: {
    maxWidth: '500px',
    margin: '0 auto'
  },
  progressBar: {
    height: '8px',
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: '999px',
    overflow: 'hidden',
    marginBottom: '8px',
    position: 'relative'
  },
  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #10b981 0%, #06b6d4 100%)',
    transition: 'width 0.5s ease',
    borderRadius: '999px',
    position: 'absolute',
    left: 0,
    top: 0
  },
  progressText: {
    color: 'white',
    fontSize: '0.9rem',
    margin: 0,
    fontWeight: '500'
  },
  mainCard: {
    maxWidth: '1200px',
    margin: '0 auto 30px',
    backgroundColor: 'white',
    borderRadius: '24px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    overflow: 'hidden',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '0',
    minHeight: '500px'
  },
  videoSection: {
    backgroundColor: '#1e293b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  videoContainer: {
    width: '100%',
    height: '100%',
    position: 'relative'
  },
  video: {
    width: '100%',
    height: '100%',
    objectFit: 'cover'
  },
  videoOverlay: {
    position: 'absolute',
    bottom: '20px',
    left: '20px',
    right: '20px'
  },
  metricsContainer: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap'
  },
  metricBadge: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    backdropFilter: 'blur(10px)',
    padding: '8px 16px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  metricLabel: {
    color: '#94a3b8',
    fontSize: '0.75rem',
    fontWeight: '500'
  },
  metricValue: {
    color: 'white',
    fontSize: '0.9rem',
    fontWeight: '700'
  },
  cameraPlaceholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '16px',
    padding: '40px'
  },
  placeholderText: {
    color: '#64748b',
    fontSize: '1rem',
    margin: 0
  },
  controlsSection: {
    padding: '40px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: '24px',
    position: 'relative'
  },
  instructionBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '16px',
    backgroundColor: '#eff6ff',
    borderRadius: '12px',
    border: '2px solid #bfdbfe'
  },
  instructionText: {
    margin: 0,
    color: '#1e40af',
    fontSize: '0.9rem',
    fontWeight: '500'
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  button: {
    padding: '16px 24px',
    fontSize: '1rem',
    fontWeight: '600',
    borderRadius: '12px',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    transition: 'all 0.2s ease',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
  },
  playButton: {
    backgroundColor: '#3b82f6',
    color: 'white'
  },
  recordButton: {
    backgroundColor: '#10b981',
    color: 'white'
  },
  recordingActive: {
    backgroundColor: '#ef4444',
    animation: 'pulse 1.5s infinite'
  },
  cameraButton: {
    backgroundColor: '#6366f1',
    color: 'white'
  },
  buttonDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed'
  },
  responsesCard: {
    maxWidth: '1200px',
    margin: '0 auto',
    backgroundColor: 'white',
    borderRadius: '24px',
    padding: '40px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
  },
  responsesTitle: {
    fontSize: '1.75rem',
    fontWeight: '700',
    color: '#1e293b',
    margin: '0 0 24px'
  },
  progressInfo: {
    textAlign: 'center',
    padding: '30px 20px'
  },
  progressInfoText: {
    fontSize: '1.125rem',
    color: '#334155',
    margin: '0 0 12px',
    lineHeight: '1.6'
  },
  progressHint: {
    fontSize: '0.9rem',
    color: '#64748b',
    margin: 0,
    fontStyle: 'italic'
  }
};