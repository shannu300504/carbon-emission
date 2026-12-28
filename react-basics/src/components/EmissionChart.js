import React, { useMemo } from "react";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const CATEGORY_COLORS = {
  Car: { bg: "rgba(239, 68, 68, 0.75)", border: "#dc2626" },
  Bike: { bg: "rgba(59, 130, 246, 0.75)", border: "#2563eb" },
  Electricity: { bg: "rgba(34, 197, 94, 0.75)", border: "#16a34a" },
};

const FALLBACK_COLORS = [
  { bg: "rgba(168, 85, 247, 0.75)", border: "#9333ea" },
  { bg: "rgba(245, 158, 11, 0.75)", border: "#d97706" },
  { bg: "rgba(20, 184, 166, 0.75)", border: "#0d9488" },
];

function EmissionChart({ activities = [] }) {
  const items = Array.isArray(activities) ? activities : activities?.items || [];

  const { labels, values, backgroundColors, borderColors } = useMemo(() => {
    const grouped = {
      Car: 0,
      Bike: 0,
      Electricity: 0,
    };

    items.forEach((item) => {
      const name = item.activity || "Other";
      const emission = Number(item.emission) || 0;
      grouped[name] = (grouped[name] || 0) + emission;
    });

    const categoryLabels = Object.keys(grouped);
    const categoryValues = categoryLabels.map((label) =>
      Number(grouped[label].toFixed(2))
    );

    let fallbackIndex = 0;
    const bgColors = [];
    const bdColors = [];

    categoryLabels.forEach((label) => {
      if (CATEGORY_COLORS[label]) {
        bgColors.push(CATEGORY_COLORS[label].bg);
        bdColors.push(CATEGORY_COLORS[label].border);
      } else {
        const color = FALLBACK_COLORS[fallbackIndex % FALLBACK_COLORS.length];
        fallbackIndex += 1;
        bgColors.push(color.bg);
        bdColors.push(color.border);
      }
    });

    return {
      labels: categoryLabels,
      values: categoryValues,
      backgroundColors: bgColors,
      borderColors: bdColors,
    };
  }, [items]);

  if (items.length === 0) {
    return (
      <div className="chart-empty-state">
        Add an activity to visualize your carbon emissions breakdown.
      </div>
    );
  }

  const data = {
    labels,
    datasets: [
      {
        label: "Carbon Emission (kg CO₂)",
        data: values,
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 2,
        borderRadius: 8,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 800,
      easing: "easeOutQuart",
    },
    plugins: {
      legend: {
        display: true,
        position: "top",
      },
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${ctx.parsed.y} kg CO₂`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "kg CO₂",
        },
      },
    },
  };

  return (
    <div className="chart-container">
      <Bar data={data} options={options} />
    </div>
  );
}

export default EmissionChart;
