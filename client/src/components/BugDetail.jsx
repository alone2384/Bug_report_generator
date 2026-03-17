import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { ArrowLeft, Trash2, AlertCircle } from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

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

export default function BugDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bug, setBug] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get(`${API}/bugs/${id}`)
      .then(({ data }) => setBug(data.data))
      .catch(() => toast.error("Failed to load bug"))
      .finally(() => setLoading(false));
  }, [id]);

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

  const formatOptional = (value) => {
    if (value === undefined || value === null || value === "") return "N/A";
    return value;
  };

  const handleDelete = async () => {
    if (!confirm("Delete this bug report permanently?")) return;
    try {
      await axios.delete(`${API}/bugs/${id}`);
      toast.success("Deleted");
      navigate("/");
    } catch {
      toast.error("Delete failed");
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <div className="loader" />
      </div>
    );
  }

  if (!bug) {
    return (
      <div className="empty-state">
        <AlertCircle size={48} />
        <h2>Bug not found</h2>
        <button className="btn-primary" onClick={() => navigate("/")}>
          Back to list
        </button>
      </div>
    );
  }

  return (
    <div className="detail-page">
      {/* Header */}
      <div className="detail-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          <ArrowLeft size={18} /> Back
        </button>
        <div className="detail-header-actions">
          <button
            className="btn-secondary"
            onClick={() => navigate(`/bug/${id}/edit`)}
          >
            Edit
          </button>
          <button className="btn-danger" onClick={handleDelete}>
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </div>

      <div className="detail-title-row">
        <span className="bug-id-lg">{bug.bugId}</span>
        <h1 className="detail-title">{bug.title}</h1>
      </div>

      {/* Meta badges */}
      <div className="detail-badges">
        <span className="badge badge-type">{bug.type || "Bug"}</span>
        <span
          className={`status-badge status-${bug.status
            .replace(" ", "-")
            .toLowerCase()}`}
        >
          {bug.status}
        </span>
        <span className={`badge ${SEVERITY_COLOR[bug.severity]}`}>
          {bug.severity}
        </span>
        <span className={`badge ${PRIORITY_COLOR[bug.priority]}`}>
          {bug.priority}
        </span>
        {bug.pdf?.url && (
          <a
            href={bug.pdf.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            View PDF
          </a>
        )}
      </div>

      {/* Info grid */}
      <div className="detail-grid">
        <InfoBlock label="Module" value={bug.module} />
        <InfoBlock label="Reported By" value={bug.reportedBy} />
        <InfoBlock
          label="Date Reported"
          value={formatDate(bug.dateReported)}
        />
        <InfoBlock
          label="Platform"
          value={formatOptional(bug.environment?.platform)}
        />
        <InfoBlock
          label="OS"
          value={formatOptional(bug.environment?.os)}
        />
        <InfoBlock
          label="Browser"
          value={formatOptional(bug.environment?.browser)}
        />
        <InfoBlock
          label="App Build"
          value={formatOptional(bug.environment?.appBuild)}
        />
      </div>

      {/* Summary */}
      <Section title="Summary">
        <p className="detail-text">{bug.summary}</p>
      </Section>

      {/* Pre-conditions */}
      {bug.preconditions?.length > 0 && (
        <Section title="Pre-conditions">
          <ul className="detail-list">
            {bug.preconditions.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </Section>
      )}

      {/* Steps */}
      {bug.stepsToReproduce?.length > 0 && (
        <Section title="Steps to Reproduce">
          <ol className="detail-list ordered">
            {bug.stepsToReproduce.map((s, i) => (
              <li key={i}>{s.description}</li>
            ))}
          </ol>
        </Section>
      )}

      {/* Expected / Actual */}
      <div className="result-grid">
        <Section title="Expected Result">
          <p className="detail-text">
            {formatOptional(bug.expectedResult)}
          </p>
        </Section>
        <Section title="Actual Result" className="result-actual">
          <p className="detail-text">
            {formatOptional(bug.actualResult)}
          </p>
        </Section>
      </div>

      {/* Attachments */}
      {bug.attachments?.length > 0 && (
        <Section title="Attachments">
          <div className="attachment-grid">
            {bug.attachments.map((a, i) => (
              <a
                key={i}
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="attachment-thumb"
              >
                <img src={a.url} alt={a.name} />
                <span>{a.name}</span>
              </a>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function InfoBlock({ label, value }) {
  return (
    <div className="info-block">
      <span className="info-label">{label}</span>
      <span className="info-value">{value}</span>
    </div>
  );
}

function Section({ title, children, className = "" }) {
  return (
    <section className={`detail-section ${className}`}>
      <h3 className="detail-section-title">{title}</h3>
      {children}
    </section>
  );
}
