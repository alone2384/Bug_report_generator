import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Plus,
  Trash2,
  Upload,
  X,
  ChevronDown,
  AlertCircle,
  Bug,
  Sparkles,
  Wrench,
  ListChecks,
  FileText,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const INITIAL_FORM = {
  type: "Bug",
  title: "",
  status: "New",
  severity: "High",
  priority: "P1",
  platform: "Web Application",
  os: "",
  browser: "",
  appBuild: "",
  module: "",
  reportedBy: "",
  dateReported: new Date().toISOString().slice(0, 10),
  summary: "",
  preconditions: [""],
  stepsToReproduce: [{ description: "" }],
  expectedResult: "",
  actualResult: "",
};

const TYPE_OPTIONS = [
  { value: "Bug", label: "Bug", icon: Bug },
  { value: "New feature", label: "New feature", icon: Sparkles },
  { value: "Enhancement", label: "Enhancement", icon: Wrench },
  {
    value: "Dev task / maintenance",
    label: "Dev task / maintenance",
    icon: ListChecks,
  },
  { value: "Documentation", label: "Documentation", icon: FileText },
];

export default function BugForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [form, setForm] = useState(INITIAL_FORM);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [typeOpen, setTypeOpen] = useState(false);
  const [loaded, setLoaded] = useState(!isEdit);

  const selectedType =
    TYPE_OPTIONS.find((opt) => opt.value === form.type) || TYPE_OPTIONS[0];

  const handleTypeSelect = (value) => {
    setForm((prev) => ({ ...prev, type: value }));
    setTypeOpen(false);
  };

  // Generic field setter
  const set = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  // Nested env fields
  const setEnv = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  // Preconditions
  const updatePrecondition = (i, val) =>
    setForm((prev) => {
      const arr = [...prev.preconditions];
      arr[i] = val;
      return { ...prev, preconditions: arr };
    });
  const addPrecondition = () =>
    setForm((prev) => ({
      ...prev,
      preconditions: [...prev.preconditions, ""],
    }));
  const removePrecondition = (i) =>
    setForm((prev) => ({
      ...prev,
      preconditions: prev.preconditions.filter((_, idx) => idx !== i),
    }));

  // Steps
  const updateStep = (i, val) =>
    setForm((prev) => {
      const arr = [...prev.stepsToReproduce];
      arr[i] = { description: val };
      return { ...prev, stepsToReproduce: arr };
    });
  const addStep = () =>
    setForm((prev) => ({
      ...prev,
      stepsToReproduce: [...prev.stepsToReproduce, { description: "" }],
    }));
  const removeStep = (i) =>
    setForm((prev) => ({
      ...prev,
      stepsToReproduce: prev.stepsToReproduce.filter((_, idx) => idx !== i),
    }));

  // File attach
  const handleFiles = (e) => {
    const selected = Array.from(e.target.files);
    const valid = selected.filter((f) =>
      ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(f.type)
    );
    if (valid.length !== selected.length) {
      toast.error("Only image files (JPG, PNG, GIF, WEBP) are allowed");
    }
    setFiles((prev) => [...prev, ...valid]);
    setPreviews((prev) => [
      ...prev,
      ...valid.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })),
    ]);
    e.target.value = "";
  };

  const removeFile = (i) => {
    URL.revokeObjectURL(previews[i].url);
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
    setPreviews((prev) => prev.filter((_, idx) => idx !== i));
  };

  // Load existing bug details in edit mode
  useEffect(() => {
    if (!isEdit) return;

    setLoaded(false);
    axios
      .get(`${API}/bugs/${id}`)
      .then(({ data }) => {
        const bug = data.data;
        if (!bug) return;
        setForm({
          type: bug.type || "Bug",
          title: bug.title || "",
          status: bug.status || "New",
          severity: bug.severity || "High",
          priority: bug.priority || "P1",
          platform: bug.environment?.platform || "",
          os: bug.environment?.os || "",
          browser: bug.environment?.browser || "",
          appBuild: bug.environment?.appBuild || "",
          module: bug.module || "",
          reportedBy: bug.reportedBy || "",
          dateReported: bug.dateReported
            ? new Date(bug.dateReported).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
          summary: bug.summary || "",
          preconditions:
            bug.preconditions && bug.preconditions.length
              ? bug.preconditions
              : [""],
          stepsToReproduce:
            bug.stepsToReproduce && bug.stepsToReproduce.length
              ? bug.stepsToReproduce
              : [{ description: "" }],
          expectedResult: bug.expectedResult || "",
          actualResult: bug.actualResult || "",
        });
      })
      .catch(() => {
        toast.error("Failed to load bug for editing");
        navigate("/");
      })
      .finally(() => setLoaded(true));
  }, [isEdit, id, navigate]);

  // Validation
  const validate = () => {
    const e = {};
    if (!form.title.trim()) e.title = "Title is required";
    if (!form.summary.trim()) e.summary = "Summary is required";
    if (!form.module.trim()) e.module = "Module is required";
    if (!form.reportedBy.trim()) e.reportedBy = "Reporter name is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error("Please fix the errors before submitting");
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("type", form.type);
      fd.append("title", form.title);
      fd.append("status", form.status);
      fd.append("severity", form.severity);
      fd.append("priority", form.priority);
      fd.append("platform", form.platform);
      fd.append("os", form.os);
      fd.append("browser", form.browser);
      fd.append("appBuild", form.appBuild);
      fd.append("module", form.module);
      fd.append("reportedBy", form.reportedBy);
      fd.append("dateReported", form.dateReported);
      fd.append("summary", form.summary);
      fd.append("expectedResult", form.expectedResult);
      fd.append("actualResult", form.actualResult);
      fd.append(
        "preconditions",
        JSON.stringify(form.preconditions.filter((p) => p.trim()))
      );
      fd.append(
        "stepsToReproduce",
        JSON.stringify(
          form.stepsToReproduce.filter((s) => s.description.trim())
        )
      );
      files.forEach((f) => fd.append("attachments", f));

      if (isEdit) {
        await axios.put(`${API}/bugs/${id}`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Bug updated successfully!");
        navigate(`/bug/${id}`);
      } else {
        await axios.post(`${API}/bugs`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Bug report submitted successfully!");
        navigate("/");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Submission failed");
    } finally {
      setLoading(false);
    }
  };

  if (!loaded) {
    return (
      <div className="loading-state">
        <div className="loader" />
      </div>
    );
  }

  return (
    <div className="form-page">
      <div className="form-header">
        <h1>{isEdit ? "Edit Bug" : "New Bug Report"}</h1>
        <p>
          {isEdit
            ? "Update the fields below and save your changes."
            : "Document a bug with all the details needed to reproduce and fix it."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bug-form" noValidate>
      {/* ── BASIC INFO ── */}
      <section className="form-section">
        <h2 className="section-title">Basic Information</h2>

        <div className="field-row">
        <div className="field">
          <label>Issue Type</label>
          <div className="type-dropdown">
          <button
            type="button"
            className={`dropdown-trigger ${typeOpen ? "open" : ""}`}
            onClick={() => setTypeOpen((open) => !open)}
          >
            <span className="dropdown-trigger-label">
            {selectedType.label}
            </span>
            <ChevronDown size={16} className="dropdown-chevron" />
          </button>
          {typeOpen && (
            <div className="dropdown-menu">
            {TYPE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = opt.value === form.type;
              return (
              <button
                type="button"
                key={opt.value}
                className={`dropdown-option ${active ? "active" : ""}`}
                onClick={() => handleTypeSelect(opt.value)}
              >
                <span className="dropdown-option-icon">
                <Icon size={16} />
                </span>
                <span className="dropdown-option-label">{opt.label}</span>
              </button>
              );
            })}
            </div>
          )}
          </div>
          <p className="field-hint">
          Choose whether this is a bug, feature, enhancement, task, or doc.
          </p>
        </div>
        </div>

        <div className="field full">
            <label>
              Title <span className="req">*</span>
            </label>
            <input
              type="text"
              placeholder="Short, descriptive bug title"
              value={form.title}
              onChange={set("title")}
              className={errors.title ? "input-error" : ""}
            />
            {errors.title && <span className="error-msg">{errors.title}</span>}
          </div>

          <div className="field-row">
            <div className="field">
              <label>Status</label>
              <div className="select-wrap">
                <select value={form.status} onChange={set("status")}>
                  {["New", "In Progress", "Resolved", "Closed", "Reopened"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    )
                  )}
                </select>
                <ChevronDown size={16} className="select-icon" />
              </div>
            </div>

            <div className="field">
              <label>Severity</label>
              <div className="select-wrap">
                <select value={form.severity} onChange={set("severity")}>
                  {["Critical", "High", "Medium", "Low"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="select-icon" />
              </div>
            </div>

            <div className="field">
              <label>Priority</label>
              <div className="select-wrap">
                <select value={form.priority} onChange={set("priority")}>
                  {["P1", "P2", "P3", "P4"].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="select-icon" />
              </div>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label>
                Module <span className="req">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Classroom → Lecture"
                value={form.module}
                onChange={set("module")}
                className={errors.module ? "input-error" : ""}
              />
              {errors.module && (
                <span className="error-msg">{errors.module}</span>
              )}
            </div>

            <div className="field">
              <label>
                Reported By <span className="req">*</span>
              </label>
              <input
                type="text"
                placeholder="Your name"
                value={form.reportedBy}
                onChange={set("reportedBy")}
                className={errors.reportedBy ? "input-error" : ""}
              />
              {errors.reportedBy && (
                <span className="error-msg">{errors.reportedBy}</span>
              )}
            </div>

            <div className="field">
              <label>Date Reported</label>
              <input
                type="date"
                value={form.dateReported}
                onChange={set("dateReported")}
              />
            </div>
          </div>
        </section>

        {/* ── ENVIRONMENT ── */}
        <section className="form-section">
          <h2 className="section-title">Environment</h2>
          <div className="field-row">
            <div className="field">
              <label>
                Platform
              </label>
              <input
                type="text"
                placeholder="e.g. Web Application"
                value={form.platform}
                onChange={setEnv("platform")}
              />
            </div>

            <div className="field">
              <label>
                OS
              </label>
              <input
                type="text"
                placeholder="e.g. Windows 11"
                value={form.os}
                onChange={setEnv("os")}
              />
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label>Browser</label>
              <input
                type="text"
                placeholder="e.g. Chrome 121.0"
                value={form.browser}
                onChange={setEnv("browser")}
              />
            </div>

            <div className="field">
              <label>App Build / Version</label>
              <input
                type="text"
                placeholder="e.g. v5.0.1"
                value={form.appBuild}
                onChange={setEnv("appBuild")}
              />
            </div>
          </div>
        </section>

        {/* ── SUMMARY ── */}
        <section className="form-section">
          <h2 className="section-title">Description</h2>

          <div className="field full">
            <label>
              Summary <span className="req">*</span>
            </label>
            <textarea
              rows={3}
              placeholder="Brief description of the bug"
              value={form.summary}
              onChange={set("summary")}
              className={errors.summary ? "input-error" : ""}
            />
            {errors.summary && (
              <span className="error-msg">{errors.summary}</span>
            )}
          </div>

          <div className="field full">
            <label>Expected Result</label>
            <textarea
              rows={2}
              placeholder="What should have happened?"
              value={form.expectedResult}
              onChange={set("expectedResult")}
            />
          </div>

          <div className="field full">
            <label>Actual Result</label>
            <textarea
              rows={2}
              placeholder="What actually happened?"
              value={form.actualResult}
              onChange={set("actualResult")}
            />
          </div>
        </section>

        {/* ── PRE-CONDITIONS ── */}
        <section className="form-section">
          <h2 className="section-title">Pre-conditions</h2>
          {form.preconditions.map((pc, i) => (
            <div key={i} className="dynamic-row">
              <span className="row-number">{i + 1}</span>
              <input
                type="text"
                placeholder={`Pre-condition ${i + 1}`}
                value={pc}
                onChange={(e) => updatePrecondition(i, e.target.value)}
              />
              {form.preconditions.length > 1 && (
                <button
                  type="button"
                  className="icon-btn remove"
                  onClick={() => removePrecondition(i)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          <button type="button" className="add-btn" onClick={addPrecondition}>
            <Plus size={16} /> Add Pre-condition
          </button>
        </section>

        {/* ── STEPS TO REPRODUCE ── */}
        <section className="form-section">
          <h2 className="section-title">Steps to Reproduce</h2>
          {form.stepsToReproduce.map((step, i) => (
            <div key={i} className="dynamic-row">
              <span className="row-number">{i + 1}</span>
              <input
                type="text"
                placeholder={`Step ${i + 1} description`}
                value={step.description}
                onChange={(e) => updateStep(i, e.target.value)}
              />
              {form.stepsToReproduce.length > 1 && (
                <button
                  type="button"
                  className="icon-btn remove"
                  onClick={() => removeStep(i)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          <button type="button" className="add-btn" onClick={addStep}>
            <Plus size={16} /> Add Step
          </button>
        </section>

        {/* ── ATTACHMENTS ── */}
        <section className="form-section">
          <h2 className="section-title">Attachments</h2>
          <p className="section-hint">
            Upload screenshots or images (JPG, PNG, GIF, WEBP · max 10 MB each · up to 5 files)
          </p>

          <label className="upload-area">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFiles}
              style={{ display: "none" }}
            />
            <Upload size={32} className="upload-icon" />
            <span className="upload-text">
              Click to upload or drag & drop
            </span>
            <span className="upload-hint">Images only</span>
          </label>

          {previews.length > 0 && (
            <div className="preview-grid">
              {previews.map((p, i) => (
                <div key={i} className="preview-card">
                  <img src={p.url} alt={p.name} />
                  <div className="preview-info">
                    <span title={p.name}>{p.name}</span>
                    <button
                      type="button"
                      className="icon-btn remove"
                      onClick={() => removeFile(i)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── SUBMIT ── */}
        <div className="form-actions">
          {Object.keys(errors).length > 0 && (
            <div className="form-error-banner">
              <AlertCircle size={16} />
              Please fill in all required fields
            </div>
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate("/")}
          >
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? (
              <span className="spinner" />
            ) : (
              isEdit ? "Save Changes" : "Submit Bug Report"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
