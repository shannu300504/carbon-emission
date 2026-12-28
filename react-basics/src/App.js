import React, { useState, useEffect, useCallback } from "react";
import { Routes, Route } from "react-router-dom";
import axios from "axios";

import Layout from "./layout/Layout";
import Loader from "./components/Loader";

import Home from "./pages/Home";
import Add from "./pages/Add";
import Table from "./pages/Table";
import Chart from "./pages/Chart";

import "./App.css";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

function App() {
  const [activities, setActivities] = useState([]);
  const [totalEmission, setTotalEmission] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const fetchActivities = useCallback(async () => {
    setErrorMessage("");
    try {
      const [activitiesRes, totalRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/activities`, { timeout: 8000 }),
        axios.get(`${API_BASE_URL}/total`, { timeout: 8000 }),
      ]);

      const items = Array.isArray(activitiesRes.data)
        ? activitiesRes.data
        : activitiesRes.data?.items || [];

      setActivities(items);

      const serverTotal =
        typeof totalRes.data?.total === "number"
          ? totalRes.data.total
          : items.reduce((sum, a) => sum + Number(a.emission || 0), 0);

      setTotalEmission(serverTotal);
    } catch (err) {
      const serverMsg =
        err.response?.data?.error ||
        "Unable to connect to the server. Make sure the backend is running on port 5000.";
      setErrorMessage(serverMsg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  return (
    <Layout>
      {errorMessage && (
        <div role="alert" className="alert-error app-global-alert">
          <span>{errorMessage}</span>
          <button
            type="button"
            className="btn-retry"
            onClick={() => {
              setLoading(true);
              fetchActivities();
            }}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Loader message="Loading carbon data..." />
      ) : (
        <Routes>
          <Route path="/" element={<Home total={totalEmission} />} />
          <Route path="/add" element={<Add refresh={fetchActivities} />} />
          <Route
            path="/table"
            element={
              <Table
                activities={activities}
                refresh={fetchActivities}
              />
            }
          />
          <Route path="/chart" element={<Chart activities={activities} />} />
        </Routes>
      )}
    </Layout>
  );
}

export default App;
