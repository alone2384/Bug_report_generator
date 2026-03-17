import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCw,
  Trash2,
  Eye,
  Bug,
  ListChecks,
  Flame,
  Pencil,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const STATUS_ICONS = {
  New: <Clock size={14} />,
  "In Progress": <RefreshCw size={14} />,
  Resolved: <CheckCircle2 size={14} />,
  Closed: <XCircle size={14} />,
  Reopened: <AlertTriangle size={14} />,
};

const SEVERITY_COLOR = {
  Critical: "sev-critical",
  High: "sev-high",
  Medium: "sev-medium",
  Low: "sev-low",
};

const PRIORITY_COLOR = {
  P1: "pri-p1",
  P2: "pri-p2",
  P3: "pri-p3",
  P4: "pri-p4",
};

export default function BugList() {
  const [bugs, setBugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortConfig, setSortConfig] = useState({ field: "date", direction: "desc" });
  const navigate = useNavigate();

  const fetchBugs = async () => {
    try {
      const { data } = await axios.get(`${API}/bugs`);
      setBugs(data.data);
    } catch {
      toast.error("Failed to load bug reports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBugs();
  }, []);

  const formatDate = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const sortedBugs = [...bugs].sort((a, b) => {
    const da = new Date(a.dateReported).getTime();
    const db = new Date(b.dateReported).getTime();
    const field = sortConfig.field;
    const direction = sortConfig.direction;

    if (field === "date") {
      return direction === "desc" ? db - da : da - db;
    }

    if (field === "priority") {
      const order = { P1: 1, P2: 2, P3: 3, P4: 4 };
      const pa = order[a.priority] || 5;
      const pb = order[b.priority] || 5;
      if (pa !== pb) {
        return direction === "asc" ? pa - pb : pb - pa;
      }
      return db - da;
    }

    if (field === "status") {
      const order = {
        New: 1,
        "In Progress": 2,
        Reopened: 3,
        Resolved: 4,
        Closed: 5,
      };
      const sa = order[a.status] || 99;
      const sb = order[b.status] || 99;
      if (sa !== sb) {
        return direction === "asc" ? sa - sb : sb - sa;
      }
      return db - da;
    }

    if (field === "severity") {
      const order = { Critical: 1, High: 2, Medium: 3, Low: 4 };
      const sa = order[a.severity] || 5;
      const sb = order[b.severity] || 5;
      if (sa !== sb) {
        return direction === "asc" ? sa - sb : sb - sa;
      }
      return db - da;
    }

    if (field === "type") {
      const ta = (a.type || "").toString();
      const tb = (b.type || "").toString();
      const cmp = ta.localeCompare(tb, undefined, { sensitivity: "base" });
      if (cmp !== 0) {
        return direction === "asc" ? cmp : -cmp;
      }
      return db - da;
    }

    if (field === "module") {
      const ma = (a.module || "").toString();
      const mb = (b.module || "").toString();
      const cmp = ma.localeCompare(mb, undefined, { sensitivity: "base" });
      if (cmp !== 0) {
        return direction === "asc" ? cmp : -cmp;
      }
      return db - da;
    }

    if (field === "reporter") {
      const ra = (a.reportedBy || "").toString();
      const rb = (b.reportedBy || "").toString();
      const cmp = ra.localeCompare(rb, undefined, { sensitivity: "base" });
      if (cmp !== 0) {
        return direction === "asc" ? cmp : -cmp;
      }
      return db - da;
    }

    // fallback to newest first
    return db - da;
  });

  const deleteBug = async (id, e) => {
    e.stopPropagation();
    if (!confirm("Delete this bug report?")) return;
    try {
      await axios.delete(`${API}/bugs/${id}`);
      toast.success("Bug report deleted");
      setBugs((prev) => prev.filter((b) => b._id !== id));
    } catch {
      toast.error("Delete failed");
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <div className="loader" />
        <p>Loading bug reports…</p>
      </div>
    );
  }

  if (bugs.length === 0) {
    return (
      <div className="empty-state">
        <Bug size={56} className="empty-icon" />
        <h2>No bug reports yet</h2>
        <p>Click "New Report" to file your first bug.</p>
        <button className="btn-primary" onClick={() => navigate("/new")}>
          Create First Report
        </button>
      </div>
    );
  }

  return (
    <div className="list-page">
      <div className="list-header">
        <div>
          <h1>Bug Reports</h1>
          <p>
            {bugs.length} report{bugs.length !== 1 ? "s" : ""} found
          </p>
        </div>
        <div className="list-header-right">
          <button className="btn-primary" onClick={() => navigate("/new")}>
            + New Report
          </button>
        </div>
      </div>

      {/* Top summary cards */}
      <div className="list-metrics">
        <MetricCard
          label="Total"
          value={bugs.length}
          icon={<ListChecks size={16} />}
        />
        <MetricCard
          label="Open"
          value={bugs.filter((b) =>
            ["New", "In Progress", "Reopened"].includes(b.status)
          ).length}
          tone="info"
          icon={<Clock size={16} />}
        />
        <MetricCard
          label="Resolved"
          value={bugs.filter((b) => ["Resolved", "Closed"].includes(b.status)).length}
          tone="success"
          icon={<CheckCircle2 size={16} />}
        />
        <MetricCard
          label="Critical"
          value={bugs.filter((b) => b.severity === "Critical").length}
          tone="danger"
          icon={<Flame size={16} />}
        />
      </div>

      <div className="sort-bar">
        <span className="sort-bar-label">Sort</span>
        <div className="sort-bar-group">
          <div className="sort-chip">
            <span className="sort-chip-label">Type</span>
            <select
              className="sort-chip-select"
              value={
                sortConfig.field === "type"
                  ? sortConfig.direction === "asc"
                    ? "type_az"
                    : "type_za"
                  : ""
              }
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setSortConfig({
                  field: "type",
                  direction: value === "type_az" ? "asc" : "desc",
                });
              }}
            >
              <option value="">A-Z / Z-A</option>
              <option value="type_az">A → Z</option>
              <option value="type_za">Z → A</option>
            </select>
          </div>

          <div className="sort-chip">
            <span className="sort-chip-label">Status</span>
            <select
              className="sort-chip-select"
              value={sortConfig.field === "status" ? "status_flow" : ""}
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setSortConfig({ field: "status", direction: "asc" });
              }}
            >
              <option value="">New → Closed</option>
              <option value="status_flow">New → Closed</option>
            </select>
          </div>

          <div className="sort-chip">
            <span className="sort-chip-label">Priority</span>
            <select
              className="sort-chip-select"
              value={
                sortConfig.field === "priority"
                  ? sortConfig.direction === "asc"
                    ? "priority_high"
                    : "priority_low"
                  : ""
              }
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setSortConfig({
                  field: "priority",
                  direction: value === "priority_high" ? "asc" : "desc",
                });
              }}
            >
              <option value="">High/Low</option>
              <option value="priority_high">High → Low</option>
              <option value="priority_low">Low → High</option>
            </select>
          </div>

          <div className="sort-chip">
            <span className="sort-chip-label">Module</span>
            <select
              className="sort-chip-select"
              value={
                sortConfig.field === "module"
                  ? sortConfig.direction === "asc"
                    ? "module_az"
                    : "module_za"
                  : ""
              }
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setSortConfig({
                  field: "module",
                  direction: value === "module_az" ? "asc" : "desc",
                });
              }}
            >
              <option value="">A-Z / Z-A</option>
              <option value="module_az">A → Z</option>
              <option value="module_za">Z → A</option>
            </select>
          </div>

          <div className="sort-chip">
            <span className="sort-chip-label">Reported By</span>
            <select
              className="sort-chip-select"
              value={
                sortConfig.field === "reporter"
                  ? sortConfig.direction === "asc"
                    ? "reporter_az"
                    : "reporter_za"
                  : ""
              }
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setSortConfig({
                  field: "reporter",
                  direction: value === "reporter_az" ? "asc" : "desc",
                });
              }}
            >
              <option value="">A-Z / Z-A</option>
              <option value="reporter_az">A → Z</option>
              <option value="reporter_za">Z → A</option>
            </select>
          </div>

          <div className="sort-chip">
            <span className="sort-chip-label">Date</span>
            <select
              className="sort-chip-select"
              value={
                sortConfig.field === "date"
                  ? sortConfig.direction === "desc"
                    ? "date_newest"
                    : "date_oldest"
                  : ""
              }
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setSortConfig({
                  field: "date",
                  direction: value === "date_newest" ? "desc" : "asc",
                });
              }}
            >
              <option value="">Newest / Oldest</option>
              <option value="date_newest">Newest first</option>
              <option value="date_oldest">Oldest first</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bug-table-wrap">
        <table className="bug-table">
          <thead>
            <tr>
              <th>Bug ID</th>
              <th>Type</th>
              <th>Title</th>
              <th>Status</th>
              <th>Severity</th>
              <th>Priority</th>
              <th>Module</th>
              <th>Reported By</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedBugs.map((bug) => (
              <tr
                key={bug._id}
                onClick={() => navigate(`/bug/${bug._id}`)}
                className="bug-row"
              >
                <td>
                  <span className="bug-id">{bug.bugId}</span>
                </td>
                <td>
                  <span className="badge badge-type">{bug.type || "Bug"}</span>
                </td>
                <td className="bug-title-cell">{bug.title}</td>
                <td>
                  <span className={`status-badge status-${bug.status.replace(" ", "-").toLowerCase()}`}>
                    {STATUS_ICONS[bug.status]}
                    {bug.status}
                  </span>
                </td>
                <td>
                  <span className={`badge ${SEVERITY_COLOR[bug.severity]}`}>
                    {bug.severity}
                  </span>
                </td>
                <td>
                  <span className={`badge ${PRIORITY_COLOR[bug.priority]}`}>
                    {bug.priority}
                  </span>
                </td>
                <td className="module-cell">{bug.module}</td>
                <td>{bug.reportedBy}</td>
                <td className="date-cell">{formatDate(bug.dateReported)}</td>
                <td className="actions-cell" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="icon-btn view"
                    title="View"
                    onClick={() => navigate(`/bug/${bug._id}`)}
                  >
                    <Eye size={16} />
                  </button>
                  <button
                    className="icon-btn edit"
                    title="Edit"
                    onClick={() => navigate(`/bug/${bug._id}/edit`)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="icon-btn remove"
                    title="Delete"
                    onClick={(e) => deleteBug(bug._id, e)}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MetricCard({ label, value, tone = "default", icon }) {
  return (
    <div className={`metric-card metric-${tone}`}>
      <div className="metric-icon">{icon}</div>
      <div className="metric-body">
        <span className="metric-label">{label}</span>
        <span className="metric-value">{value}</span>
      </div>
    </div>
  );
}

