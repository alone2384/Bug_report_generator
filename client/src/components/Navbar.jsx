import { Link, useLocation } from "react-router-dom";
import { Bug, PlusCircle, List } from "lucide-react";

export default function Navbar() {
  const { pathname } = useLocation();
  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Bug size={26} className="brand-icon" />
        <span className="brand-text">BugTracker</span>
      </div>
      <div className="navbar-links">
        <Link to="/" className={`nav-link ${pathname === "/" ? "active" : ""}`}>
          <List size={18} />
          All Reports
        </Link>
        <Link
          to="/new"
          className={`nav-link nav-link-cta ${pathname === "/new" ? "active" : ""}`}
        >
          <PlusCircle size={18} />
          New Report
        </Link>
      </div>
    </nav>
  );
}
