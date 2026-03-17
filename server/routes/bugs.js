const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const PDFDocument = require("pdfkit");
const ImageKit = require("imagekit");
const BugReport = require("../models/BugReport");

// Use local disk storage for attachments (no external auth)
const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Static assets for PDF header
const assetsDir = path.join(__dirname, "..", "assets");
const logoPath = path.join(assetsDir, "Sheryians_new_logo_black.png");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || "";
    cb(null, `${unique}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only image files are allowed"), false);
  },
});

// ImageKit client for saving generated PDFs
const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
});

async function createBugPdf(bug) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const env = bug.environment || {};

    const sanitizePdfText = (value) => {
      if (value === undefined || value === null) return "";
      const text = String(value);

      // PDFKit standard fonts support WinAnsi. Normalize to safe ASCII to avoid mojibake.
      return text
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/\u2026/g, "...")
        .replace(/[\u2190-\u21FF]/g, "->")
        .replace(/\u00A0/g, " ")
        .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "");
    };

    const formatOptional = (value) => {
      if (value === undefined || value === null || value === "") return "N/A";
      const sanitized = sanitizePdfText(value).trim();
      return sanitized || "N/A";
    };

    const formatDate = (value) => {
      if (!value) return "N/A";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return "N/A";
      return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
    };

    const leftX = doc.page.margins.left;
    const rightX = doc.page.width - doc.page.margins.right;
    const contentWidth = rightX - leftX;
    const pageBottom = () => doc.page.height - doc.page.margins.bottom;

    const measureTextHeight = (text, options) => {
      const {
        width,
        font = "Helvetica",
        size = 10,
        align = "left",
        lineGap = 1,
      } = options;

      doc.font(font).fontSize(size);
      return doc.heightOfString(String(text), { width, align, lineGap });
    };

    const ensureSpace = (requiredHeight = 40) => {
      if (doc.y + requiredHeight > pageBottom()) {
        doc.addPage();
      }
    };

    const sectionTitle = (title, subtitle) => {
      const safeTitle = sanitizePdfText(title);
      const safeSubtitle = subtitle ? sanitizePdfText(subtitle) : "";
      ensureSpace(subtitle ? 42 : 30);
      const titleY = doc.y;

      doc
        .fillColor("#122733")
        .font("Helvetica-Bold")
        .fontSize(12)
        .text(safeTitle, leftX, titleY, { width: contentWidth, align: "left" });

      if (subtitle) {
        doc
          .fillColor("#5F6F78")
          .font("Helvetica")
          .fontSize(9)
          .text(safeSubtitle, leftX, doc.y + 1, { width: contentWidth, align: "left" });
      }

      const dividerY = doc.y + 5;
      doc
        .moveTo(leftX, dividerY)
        .lineTo(rightX, dividerY)
        .lineWidth(1.3)
        .strokeColor("#2E434D")
        .stroke();

      doc.y = dividerY + 7;
      doc.fillColor("#000000");
    };

    const drawKeyValueGrid = (rows) => {
      const gridX = leftX;
      const gridWidth = contentWidth;
      const labelColWidth = 165;
      const valueColWidth = gridWidth - labelColWidth;

      rows.forEach((row) => {
        const labelText = formatOptional(row.label);
        const valueText = formatOptional(row.value);
        const labelHeight = measureTextHeight(labelText, {
          width: labelColWidth - 16,
          font: "Helvetica-Bold",
          size: 10,
        });
        const valueHeight = measureTextHeight(valueText, {
          width: valueColWidth - 16,
          font: "Helvetica",
          size: 10,
        });
        const rowHeight = Math.max(22, Math.max(labelHeight, valueHeight) + 12);

        ensureSpace(rowHeight + 4);
        const rowY = doc.y;

        doc
          .rect(gridX, rowY, gridWidth, rowHeight)
          .lineWidth(0.8)
          .strokeColor("#6D7C84")
          .stroke();

        doc
          .moveTo(gridX + labelColWidth, rowY)
          .lineTo(gridX + labelColWidth, rowY + rowHeight)
          .lineWidth(0.7)
          .strokeColor("#88979E")
          .stroke();

        doc
          .fillColor("#1D313B")
          .font("Helvetica-Bold")
          .fontSize(10)
          .text(labelText, gridX + 8, rowY + 6, {
            width: labelColWidth - 16,
            lineGap: 1,
          });

        doc
          .fillColor("#1E2C34")
          .font("Helvetica")
          .fontSize(10)
          .text(valueText, gridX + labelColWidth + 8, rowY + 6, {
            width: valueColWidth - 16,
            lineGap: 1,
          });

        doc.y = rowY + rowHeight;
      });

      doc.moveDown(0.6);
      doc.fillColor("#000000");
    };

    const drawNumberedGrid = (items) => {
      const gridX = leftX;
      const gridWidth = contentWidth;
      const numColWidth = 34;
      const textColWidth = gridWidth - numColWidth;

      const normalizedItems = items && items.length ? items : ["N/A"];
      normalizedItems.forEach((item, index) => {
        const normalizedText = formatOptional(item);
        const textHeight = measureTextHeight(normalizedText, {
          width: textColWidth - 16,
          font: "Helvetica",
          size: 10,
        });
        const rowHeight = Math.max(22, textHeight + 12);

        ensureSpace(rowHeight + 4);
        const rowY = doc.y;

        doc
          .rect(gridX, rowY, gridWidth, rowHeight)
          .lineWidth(0.8)
          .strokeColor("#6D7C84")
          .stroke();

        doc
          .moveTo(gridX + numColWidth, rowY)
          .lineTo(gridX + numColWidth, rowY + rowHeight)
          .lineWidth(0.7)
          .strokeColor("#88979E")
          .stroke();

        doc
          .fillColor("#1D313B")
          .font("Helvetica-Bold")
          .fontSize(10)
          .text(`${index + 1}`, gridX + 12, rowY + 6, {
            width: numColWidth - 16,
            align: "center",
          });

        doc
          .fillColor("#1E2C34")
          .font("Helvetica")
          .fontSize(10)
          .text(normalizedText, gridX + numColWidth + 8, rowY + 6, {
            width: textColWidth - 16,
            lineGap: 1,
          });

        doc.y = rowY + rowHeight;
      });

      doc.moveDown(0.6);
      doc.fillColor("#000000");
    };

    const labelRow = (label, value, options = {}) => {
      const x = options.x || leftX + 14;
      const y = doc.y;
      const maxWidth = options.width || contentWidth - 14;
      const labelText = `${label}: `;
      const labelWidth = doc
        .font("Helvetica-Bold")
        .fontSize(11)
        .widthOfString(labelText);

      doc.font("Helvetica-Bold").fontSize(11).text(labelText, x, y, {
        width: maxWidth,
        lineBreak: false,
      });
      doc.font("Helvetica").fontSize(11).text(String(value ?? "N/A"), x + labelWidth, y, {
        width: maxWidth - labelWidth,
      });
    };

    const getResultBoxHeight = (value) => {
      const text = formatOptional(value);
      const textHeight = measureTextHeight(text, {
        width: contentWidth - 20,
        font: "Helvetica",
        size: 11,
        align: "left",
        lineGap: 2,
      });
      return Math.max(52, textHeight + 34);
    };

    const drawResultBox = (title, value, boxHeight) => {
      const boxX = leftX;
      const boxWidth = contentWidth;
      const safeTitle = sanitizePdfText(title);
      const text = formatOptional(value);
      ensureSpace(boxHeight + 8);
      const boxY = doc.y;

      doc
        .roundedRect(boxX, boxY, boxWidth, boxHeight, 5)
        .lineWidth(1)
        .strokeColor("#6F7F87")
        .stroke();

      doc
        .moveTo(boxX, boxY + 24)
        .lineTo(boxX + boxWidth, boxY + 24)
        .lineWidth(0.8)
        .strokeColor("#6F7F87")
        .stroke();

      doc
        .fillColor("#000000")
        .font("Helvetica-Bold")
        .fontSize(11)
        .text(safeTitle, boxX + 10, boxY + 7, { width: boxWidth - 20 });

      doc
        .font("Helvetica")
        .fontSize(11)
        .text(text, boxX + 10, boxY + 30, { width: boxWidth - 20, lineGap: 2 });

      doc.y = boxY + boxHeight + 10;
    };

    // Header logo
    try {
      doc.image(logoPath, leftX, 34, { width: 60 });
      doc.moveDown(0.8);
    } catch (_) {
      // Continue rendering PDF even if logo is missing
    }

    // Header info box
    const infoX = leftX + 110;
    const infoY = 30;
    const infoWidth = rightX - infoX;
    const infoHeight = 96;

    doc
      .roundedRect(infoX, infoY, infoWidth, infoHeight, 9)
      .lineWidth(1.2)
      .strokeColor("#6F7F87")
      .fillColor("#F8FBFC")
      .fillAndStroke();

    doc.save();
    doc.rect(infoX, infoY, infoWidth, infoHeight).clip();
    for (let i = 0; i < 8; i++) {
      const startX = infoX + infoWidth - 130 + i * 18;
      doc
        .moveTo(startX, infoY)
        .lineTo(startX + 90, infoY + infoHeight)
        .lineWidth(0.7)
        .strokeColor("#E7EEF1")
        .stroke();
    }
    doc.restore();

    doc
      .fillColor("#000000")
      .font("Helvetica-Bold")
      .fontSize(23)
      .text("Sheryians", infoX, infoY + 20, {
        width: infoWidth,
        align: "center",
      });

    doc
      .font("Helvetica")
      .fontSize(11)
      .text("hello@sheryians.com | +91 81091 61752", infoX, infoY + 62, {
        width: infoWidth,
        align: "center",
      });

    doc
      .fillColor("#000000")
      .font("Helvetica-Bold")
      .fontSize(20)
      .text("Application Bug Report", leftX, infoY + infoHeight + 20, {
        width: contentWidth,
        align: "center",
      });

    doc.y = infoY + infoHeight + 72;

    sectionTitle("Bug Details", "Core report identifiers and ownership");
    drawKeyValueGrid([
      { label: "Bug ID", value: bug.bugId || "Pending" },
      { label: "Bug Name", value: formatOptional(bug.title) },
      { label: "Status", value: formatOptional(bug.status) },
      { label: "Severity", value: formatOptional(bug.severity) },
      { label: "Priority", value: formatOptional(bug.priority) },
      {
        label: "Reported By",
        value: `${formatOptional(bug.reportedBy)} | ${formatDate(bug.dateReported)}`,
      },
      { label: "Module / Area Path", value: formatOptional(bug.module) },
    ]);

    sectionTitle("Environment", "Execution platform and build context");
    drawKeyValueGrid([
      { label: "Platform", value: formatOptional(env.platform) },
      { label: "OS", value: formatOptional(env.os) },
      { label: "Browser", value: formatOptional(env.browser) },
      { label: "Build / Version", value: formatOptional(env.appBuild) },
    ]);

    sectionTitle("Description", "Brief summary of the observed behavior");
    drawKeyValueGrid([{ label: "Summary", value: formatOptional(bug.summary) }]);

    sectionTitle("Pre-conditions", "State required before reproducing");
    drawNumberedGrid(
      bug.preconditions && bug.preconditions.length ? bug.preconditions : ["N/A"]
    );

    sectionTitle("Steps to Reproduce", "Ordered steps to trigger the issue");
    drawNumberedGrid(
      bug.stepsToReproduce && bug.stepsToReproduce.length
        ? bug.stepsToReproduce.map((step) =>
            formatOptional(typeof step === "string" ? step : step.description)
          )
        : ["N/A"]
    );

    const expectedBoxHeight = getResultBoxHeight(bug.expectedResult);
    const actualBoxHeight = getResultBoxHeight(bug.actualResult);
    const combinedResultsHeight = expectedBoxHeight + actualBoxHeight + 20;
    ensureSpace(combinedResultsHeight);

    drawResultBox("Expected & Result", bug.expectedResult, expectedBoxHeight);
    drawResultBox("Actual Result", bug.actualResult, actualBoxHeight);

    // Attachments page
    if (bug.attachments && bug.attachments.length) {
      const validImagePaths = bug.attachments
        .map((att) => {
          const fileName = att.fileId || (att.url ? path.basename(att.url) : "");
          if (!fileName) return null;
          return path.join(uploadsDir, fileName);
        })
        .filter(Boolean)
        .filter((p) => fs.existsSync(p))
        .filter((p) => {
          try {
            doc.openImage(p);
            return true;
          } catch (_) {
            return false;
          }
        });

      if (validImagePaths.length) {
        const pageMargins = doc.page.margins;
        const attachmentWidth = doc.page.width - pageMargins.left - pageMargins.right;
        const maxImageHeight = 260;
        let hasAttachmentPage = false;

        const startAttachmentsPage = (isContinuation = false) => {
          doc.addPage();
          doc
            .font("Helvetica-Bold")
            .fontSize(14)
            .fillColor("#000000")
            .text(isContinuation ? "Attachments (cont.)" : "Attachments", pageMargins.left, 50);
          doc.moveDown(2);
          hasAttachmentPage = true;
          return doc.y;
        };

        let y = doc.y;

        validImagePaths.forEach((imgPath, index) => {
          const img = doc.openImage(imgPath);

          if (!hasAttachmentPage) {
            y = startAttachmentsPage(false);
          }

          let availableHeight = doc.page.height - pageMargins.bottom - y;
          if (availableHeight < 120) {
            y = startAttachmentsPage(index > 0);
            availableHeight = doc.page.height - pageMargins.bottom - y;
          }

          const targetMaxHeight = Math.min(maxImageHeight, availableHeight - 4);
          if (targetMaxHeight < 40) return;

          const scale = Math.min(attachmentWidth / img.width, targetMaxHeight / img.height, 1);
          const renderW = img.width * scale;
          const renderH = img.height * scale;
          const drawX = pageMargins.left + (attachmentWidth - renderW) / 2;

          try {
            doc.image(imgPath, drawX, y, {
              width: renderW,
              height: renderH,
            });
            y += renderH + 16;
          } catch (err) {
            console.error("Failed to embed attachment into PDF:", imgPath, err.message);
          }
        });
      }
    }

    doc.end();
  });
}

// POST /api/bugs — create a new bug report
router.post("/", upload.array("attachments", 5), async (req, res) => {
  try {
    const body = req.body;

    // Parse JSON fields sent as strings from FormData
    const preconditions = body.preconditions
      ? JSON.parse(body.preconditions)
      : [];
    const stepsToReproduce = body.stepsToReproduce
      ? JSON.parse(body.stepsToReproduce)
      : [];

    // Save attachments locally (no external auth)
    const attachments = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        attachments.push({
          url: `/uploads/${file.filename}`,
          fileId: file.filename,
          name: file.originalname,
        });
      }
    }

    let bug = new BugReport({
      title: body.title,
      type: body.type || "Bug",
      status: body.status || "New",
      severity: body.severity,
      priority: body.priority,
      environment: {
        platform: body.platform,
        os: body.os,
        browser: body.browser,
        appBuild: body.appBuild,
      },
      module: body.module,
      reportedBy: body.reportedBy,
      dateReported: body.dateReported || Date.now(),
      summary: body.summary,
      preconditions,
      stepsToReproduce,
      expectedResult: body.expectedResult,
      actualResult: body.actualResult,
      attachments,
    });

    await bug.save();

    // Generate PDF summary and upload to ImageKit (best-effort)
    try {
      const pdfBuffer = await createBugPdf(bug);
      const uploadResult = await imagekit.upload({
        file: pdfBuffer,
        fileName: `${bug.bugId || "bug-report"}.pdf`,
        folder: "/bug-report-pdfs",
      });

      bug.pdf = {
        url: uploadResult.url,
        fileId: uploadResult.fileId,
        uploadedAt: new Date(),
      };
      await bug.save();
    } catch (pdfErr) {
      console.error("Failed to generate or upload bug PDF:", pdfErr.message);
    }

    res.status(201).json({ success: true, data: bug });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/bugs — list all bug reports
router.get("/", async (req, res) => {
  try {
    const bugs = await BugReport.find().sort({ createdAt: -1 });
    res.json({ success: true, data: bugs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/bugs/:id — get single bug report
router.get("/:id", async (req, res) => {
  try {
    const bug = await BugReport.findById(req.params.id);
    if (!bug) return res.status(404).json({ success: false, message: "Bug not found" });
    res.json({ success: true, data: bug });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/bugs/:id
router.delete("/:id", async (req, res) => {
  try {
    await BugReport.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "Bug report deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/bugs/:id — update existing bug report
router.put("/:id", upload.array("attachments", 5), async (req, res) => {
  try {
    const body = req.body;

    const preconditions = body.preconditions
      ? JSON.parse(body.preconditions)
      : [];
    const stepsToReproduce = body.stepsToReproduce
      ? JSON.parse(body.stepsToReproduce)
      : [];

    const bug = await BugReport.findById(req.params.id);
    if (!bug) {
      return res
        .status(404)
        .json({ success: false, message: "Bug not found" });
    }

    bug.title = body.title ?? bug.title;
    bug.type = body.type || bug.type;
    bug.status = body.status || bug.status;
    bug.severity = body.severity || bug.severity;
    bug.priority = body.priority || bug.priority;
    bug.environment = {
      platform: body.platform,
      os: body.os,
      browser: body.browser,
      appBuild: body.appBuild,
    };
    bug.module = body.module ?? bug.module;
    bug.reportedBy = body.reportedBy ?? bug.reportedBy;
    bug.dateReported = body.dateReported || bug.dateReported;
    bug.summary = body.summary ?? bug.summary;
    bug.preconditions = preconditions;
    bug.stepsToReproduce = stepsToReproduce;
    bug.expectedResult = body.expectedResult ?? bug.expectedResult;
    bug.actualResult = body.actualResult ?? bug.actualResult;

    if (req.files && req.files.length > 0) {
      const newAttachments = req.files.map((file) => ({
        url: `/uploads/${file.filename}`,
        fileId: file.filename,
        name: file.originalname,
      }));
      bug.attachments = [...(bug.attachments || []), ...newAttachments];
    }

    await bug.save();
    res.json({ success: true, data: bug });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
