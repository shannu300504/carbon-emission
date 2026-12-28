import React, { useState } from "react";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

const ACTIVITY_SUGGESTIONS = [
  { name: "Car", unit: "km (0.21 kg CO₂/km)" },
  { name: "Bike", unit: "km (0.05 kg CO₂/km)" },
  { name: "Electricity", unit: "kWh (0.82 kg CO₂/kWh)" },
];

function AddActivity({ refreshActivities }) {
  const [activity, setActivity] = useState("");
  const [value, setValue] = useState("");     
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Dynamic placeholder based on selected activity
  const normalized = activity.trim().toLowerCase();
  const valuePlaceholder =
    normalized === "electricity"
      ? "Usage in kWh"
      : normalized === "car" || normalized === "bike"
      ? "Distance in km"
      : "Value (km or kWh)";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedActivity = activity.trim();
    const numericValue = Number(value);

    if (!trimmedActivity) {
      setErrorMessage("Please enter an activity name.");
      return;
    }

    if (!Number.isFinite(numericValue) || numericValue < 0 || numericValue > 1000000) {
      setErrorMessage("Value must be a valid number between 0 and 1,000,000.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      await axios.post(
        `${API_BASE_URL}/add`,
        { activity: trimmedActivity, value: numericValue },
        { timeout: 8000 }
      );

      setActivity("");
      setValue("");
      await refreshActivities();
    } catch (err) {
      const serverMsg =
        err.response?.data?.error || "Failed to add activity. Please try again.";
      setErrorMessage(serverMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="add-activity-wrapper">
      {errorMessage && (
        <div role="alert" className="alert-error">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="activity-form">
        <input
          type="text"
          list="activity-options"
          className="form-input"
          placeholder="Select or type activity..."
          value={activity}
          maxLength={100}
          disabled={isSubmitting}
          onChange={(e) => setActivity(e.target.value)}
          required
        />
        <datalist id="activity-options">
          {ACTIVITY_SUGGESTIONS.map((item) => (
            <option key={item.name} value={item.name}>
              {item.unit}
            </option>
          ))}
        </datalist>

        <input
          type="number"
          className="form-input"
          placeholder={valuePlaceholder}
          value={value}
          step="any"
          min="0"
          max="1000000"
          disabled={isSubmitting}
          onChange={(e) => setValue(e.target.value)}
          required
        />

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? "Adding..." : "Add Activity"}
        </button>
      </form>
    </div>
  );
}

export default AddActivity;
