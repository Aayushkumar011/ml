import React, { useEffect, useState } from "react";

const RESULTS_KEY = "repeat_results_v1";

export default function Results() {
  const [results, setResults] = useState(null);

  useEffect(() => {
    const raw = localStorage.getItem(RESULTS_KEY);
    if (raw) setResults(JSON.parse(raw));
  }, []);

  const getScoreColor = (score) => {
    if (score >= 85) return "score-high";
    if (score >= 65) return "score-mid";
    return "score-low";
  };

  if (!results) {
    return (
      <div className="page-container">
        <div className="card">
          <h3>No results</h3>
          <p className="muted">Take a test first.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="card">
        <h2>Test Results</h2>

        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ fontSize: 64, fontWeight: 800, color: "#f97316" }}>{results.overall}%</div>
          <div>
            <h3>Overall Performance</h3>
            <p className="muted">Average of all six metrics across questions.</p>
          </div>
        </div>

        <div style={{ marginTop: 24 }}>
          <h3>Detailed Breakdown</h3>
          {results.detailedScores.map((d, i) => (
            <div key={i} style={{ padding: 12, borderBottom: "1px dashed #eee", marginTop: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <strong>Q{i + 1}:</strong> {d.question}
                  <div className="muted">Your answer: {d.answer}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 800 }}>{d.score}%</div>
                  <div className="muted">Overall per question</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8, marginTop: 12 }}>
                <div className={`metric ${getScoreColor(d.pronunciation)}`}>Pronunciation<br/>{d.pronunciation}%</div>
                <div className={`metric ${getScoreColor(d.fluency)}`}>Fluency<br/>{d.fluency}%</div>
                <div className={`metric ${getScoreColor(d.bodyLanguage)}`}>Body<br/>{d.bodyLanguage}%</div>
                <div className={`metric ${getScoreColor(d.vocabulary)}`}>Vocabulary<br/>{d.vocabulary}%</div>
                <div className={`metric ${getScoreColor(d.confidence)}`}>Confidence<br/>{d.confidence}%</div>
                <div className={`metric ${getScoreColor(d.grammar)}`}>Grammar<br/>{d.grammar}%</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
