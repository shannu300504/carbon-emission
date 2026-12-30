import React from "react";
import AddActivity from "../components/AddActivity";

export default function Add({ refresh }) {
  return (
    <div className="add-page">
      <h1 className="page-title">Add Activity</h1>

      <div className="card">
        <AddActivity refreshActivities={refresh} />
      </div>
    </div>
  );
}
