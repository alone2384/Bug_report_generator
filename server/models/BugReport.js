const mongoose = require("mongoose");

const TYPE_PREFIX = {
  "Bug": "SH-BUG",
  "New feature": "SH-FEAT",
  "Enhancement": "SH-IMPR",
  "Dev task / maintenance": "SH-TASK",
  "Documentation": "SH-DOC",
};

const StepSchema = new mongoose.Schema({
  description: { type: String, required: true },
});

const BugReportSchema = new mongoose.Schema(
  {
    bugId: { type: String, unique: true },
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        "Bug",
        "New feature",
        "Enhancement",
        "Dev task / maintenance",
        "Documentation",
      ],
      default: "Bug",
    },
    status: {
      type: String,
      enum: ["New", "In Progress", "Resolved", "Closed", "Reopened"],
      default: "New",
    },
    severity: {
      type: String,
      enum: ["Critical", "High", "Medium", "Low"],
      required: true,
    },
    priority: {
      type: String,
      enum: ["P1", "P2", "P3", "P4"],
      required: true,
    },
    environment: {
      platform: { type: String },
      os: { type: String },
      browser: { type: String },
      appBuild: { type: String },
    },
    module: { type: String, required: true },
    reportedBy: { type: String, required: true },
    dateReported: { type: Date, default: Date.now },
    summary: { type: String, required: true },
    preconditions: [{ type: String }],
    stepsToReproduce: [StepSchema],
    expectedResult: { type: String },
    actualResult: { type: String },
    attachments: [
      {
        url: String,
        fileId: String,
        name: String,
      },
    ],
    pdf: {
      url: String,
      fileId: String,
      uploadedAt: Date,
    },
  },
  { timestamps: true }
);

// Auto-generate Bug ID like BUG-0001
BugReportSchema.pre("save", async function (next) {
  if (!this.bugId) {
    const type = this.type || "Bug";
    const prefix = TYPE_PREFIX[type] || "SH-BUG";
    const count = await mongoose
      .model("BugReport")
      .countDocuments({ type });
    this.bugId = `${prefix}-${String(count + 1).padStart(4, "0")}`;
  }
  next();
});

module.exports = mongoose.model("BugReport", BugReportSchema);
