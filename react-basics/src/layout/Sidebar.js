import { NavLink } from "react-router-dom";
import { FaHome, FaPlus, FaTable, FaChartBar } from "react-icons/fa";
import "./layout.css";

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <h2 className="logo">🌱 Carbon Footprint Tracker</h2>

      <nav className="nav-group" aria-label="Main navigation">
        <NavLink to="/" className="nav" end>
          <FaHome /> <span>Home</span>
        </NavLink>

        <NavLink to="/add" className="nav">
          <FaPlus /> <span>Add</span>
        </NavLink>

        <NavLink to="/table" className="nav">
          <FaTable /> <span>Table</span>
        </NavLink>

        <NavLink to="/chart" className="nav">
          <FaChartBar /> <span>Chart</span>
        </NavLink>
      </nav>
    </aside>
  );
}
