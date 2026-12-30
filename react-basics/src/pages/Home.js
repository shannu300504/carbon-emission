import React from "react";

export default function Home({ total = 0 }) {
  const safeTotal = Number(total) || 0;

  return (
    <div className="home-page">
      <h1 className="page-title">Dashboard</h1>

      <div className="card stat-card">
        <h2 className="stat-label">Total Emission</h2>
        <p className="stat-value">{safeTotal.toFixed(2)} kg CO₂</p>
      </div>
    </div>
  );
}
