import React from "react";
import EmissionChart from "../components/EmissionChart";

export default function Chart({ activities }) {
  return (
    <div className="chart-page">
      <h1 className="page-title">Emission Chart</h1>

      <div className="card">
        <EmissionChart activities={activities} />
      </div>
    </div>
  );
}
