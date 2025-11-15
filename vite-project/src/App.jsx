import React from "react";
import { Routes, Route, Link } from "react-router-dom";
import TestPage from "./pages/TestPage";
import Admin from "./pages/Admin";
import Results from "./pages/Results";
import "./App.css";

export default function App() {
  return (
    <div>
      <nav className="top-nav">
        <div className="nav-inner">
          <Link to="/" className="brand">Repeat Sentence — ML</Link>

          <div className="nav-links">
            <Link to="/">Take Test</Link>
            <Link to="/admin">Admin</Link>
            <Link to="/results">Results</Link>
          </div>
        </div>
      </nav>

      <Routes>
        <Route path="/" element={<TestPage />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/results" element={<Results />} />
      </Routes>
    </div>
  );
}
