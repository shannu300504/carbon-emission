import React, { useState, useEffect } from "react";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

function ActivityList({ activities = [], refreshActivities }) {
  const [deletingId, setDeletingId] = useState(null);
  const [confirmItem, setConfirmItem] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  const items = Array.isArray(activities) ? activities : activities?.items || [];

  // Allow pressing Escape key to close the popup ("No")
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && confirmItem && deletingId === null) {
        setConfirmItem(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmItem, deletingId]);

  const handleConfirmDelete = async () => {
    if (!confirmItem || deletingId !== null) return;

    const targetId = confirmItem.id;
    setDeletingId(targetId);
    setErrorMessage("");

    try {
      await axios.delete(`${API_BASE_URL}/delete/${targetId}`, { timeout: 8000 });
      setConfirmItem(null);
      await refreshActivities();
    } catch (err) {
      const serverMsg =
        err.response?.data?.error || "Failed to delete activity. Please try again.";
      setErrorMessage(serverMsg);
      setConfirmItem(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="activity-list-wrapper">
      {errorMessage && (
        <div role="alert" className="alert-error">
          {errorMessage}
        </div>
      )}

      {/* Centered Confirmation Popup Box */}
      {confirmItem && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          onClick={() => deletingId === null && setConfirmItem(null)}
        >
          <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon" aria-hidden="true">
              ⚠️
            </div>
            <h3 id="confirm-modal-title" className="confirm-title">
              Ohh! You entered wrong?
            </h3>
            <p className="confirm-subtitle">
              Do you want to delete{" "}
              <strong>
                {confirmItem.activity} ({confirmItem.value} —{" "}
                {Number(confirmItem.emission).toFixed(2)} kg CO₂)
              </strong>
              ?
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn-yes"
                disabled={deletingId !== null}
                onClick={handleConfirmDelete}
              >
                {deletingId !== null ? "Deleting..." : "Yes"}
              </button>
              <button
                type="button"
                className="btn-no"
                disabled={deletingId !== null}
                onClick={() => setConfirmItem(null)}
              >
                No
              </button>
            </div>
          </div>
        </div>
      )}

      <table className="activity-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Activity</th>
            <th>Value</th>
            <th>Emission (kg CO₂)</th>
            <th>Date</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan="6" className="table-empty-cell">
                No activities added yet.
              </td>
            </tr>
          ) : (
            items.map((item,index) => (
              <tr key={item.id}>
                <td>{index+1}</td>
                <td>{item.activity}</td>
                <td>{item.value}</td>
                <td>{Number(item.emission).toFixed(2)}</td>
                <td className="table-date-cell">
                  {item.created_at
                    ? new Date(item.created_at + "Z").toLocaleDateString()
                    : "—"}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={deletingId === item.id}
                    onClick={() => setConfirmItem(item)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default ActivityList;
