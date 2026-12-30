import React from "react";
import ActivityList from "../components/ActivityList";

export default function Table({ activities, refresh }) {
  return (
    <div className="table-page">
      <h1 className="page-title">Activity Table</h1>

      <div className="card">
        <ActivityList
          activities={activities}
          refreshActivities={refresh}
        />
      </div>
    </div>
  );
}
