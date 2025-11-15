import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

const STORAGE_KEY = "repeat_tests_v1";

export default function Admin() {
  const [tests, setTests] = useState([]);
  const [newSentence, setNewSentence] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) setTests(JSON.parse(raw));
  }, []);

  const save = (arr) => {
    setTests(arr);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
  };

  const add = () => {
    const trimmed = newSentence.trim();
    if (!trimmed) return alert("Enter a sentence");
    save([...tests, trimmed]);
    setNewSentence("");
  };

  const remove = (i) => {
    if (!confirm("Delete this sentence?")) return;
    save(tests.filter((_, idx) => idx !== i));
  };

  const edit = (i) => {
    const val = prompt("Edit sentence:", tests[i]);
    if (val && val.trim()) {
      const arr = [...tests];
      arr[i] = val;
      save(arr);
    }
  };

  return (
    <div className="page-container">
      <div className="card">
        <h2>Admin — Manage Sentences</h2>

        <div className="admin-actions">
          <input
            className="input"
            placeholder="Type a sentence..."
            value={newSentence}
            onChange={(e) => setNewSentence(e.target.value)}
          />

          <button className="btn btn-primary" onClick={add}>
            <Plus size={16} /> Add
          </button>

          <button className="btn" onClick={() => navigate("/")}>
            Go to Test
          </button>
        </div>

        <div className="list mt-4">
          {tests.map((s, i) => (
            <div key={i} className="list-row">
              <div className="list-text">
                <strong>{i + 1}.</strong> {s}
              </div>

              <button className="btn" onClick={() => edit(i)}>Edit</button>
              <button className="btn btn-danger" onClick={() => remove(i)}>
                <Trash2 size={16} /> Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
