import { jsPDF } from "jspdf";

export interface PdfReportDifferential {
  name: string;
  confidence: number;
  icd?: string;
}

export interface PdfReportData {
  id: string;
  date: string;
  condition: string;
  description?: string;
  severity?: string;
  riskScore?: number;
  confidence?: number;
  modelUsed?: string;
  differentials?: PdfReportDifferential[];
  recommendations?: string[];
  preventionTips?: string[];
  additionalNotes?: string;
  imageUrl?: string;
  imageQuality?: number | null;
  conditionDetails?: {
    symptoms?: string[];
    causes?: string[];
    whenToSeeDoctor?: string;
    treatmentOptions?: string[];
  };
}

interface EmbeddedImage {
  dataUrl: string;
  width: number;
  height: number;
}

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 16;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = PAGE_H - 14;
const SAFE_BOTTOM_Y = PAGE_H - 22;

const NAVY: [number, number, number] = [15, 23, 42];
const TEAL: [number, number, number] = [13, 148, 136];
const TEAL_DARK: [number, number, number] = [15, 118, 110];
const SLATE_800: [number, number, number] = [30, 41, 59];
const SLATE_600: [number, number, number] = [71, 85, 105];
const SLATE_400: [number, number, number] = [148, 163, 184];
const BORDER_LIGHT: [number, number, number] = [226, 232, 240];
const CARD_BG: [number, number, number] = [248, 250, 252];
const AMBER_BG: [number, number, number] = [255, 251, 235];
const AMBER_BORDER: [number, number, number] = [253, 230, 138];
const AMBER_TEXT: [number, number, number] = [146, 64, 14];
const BLUE_BG: [number, number, number] = [239, 246, 255];
const BLUE_BORDER: [number, number, number] = [191, 219, 254];
const BLUE_TEXT: [number, number, number] = [30, 64, 175];

function severityRgb(severity?: string): [number, number, number] {
  switch (severity) {
    case "Low":
    case "Mild":
      return [34, 197, 94];
    case "Moderate":
      return [234, 179, 8];
    case "High":
    case "Severe":
      return [249, 115, 22];
    case "Critical":
      return [239, 68, 68];
    default:
      return [234, 179, 8];
  }
}

function fallbackRiskScore(severity?: string): number {
  const map: Record<string, number> = {
    Low: 25,
    Mild: 25,
    Moderate: 50,
    High: 75,
    Severe: 75,
    Critical: 100,
  };
  return map[severity || ""] ?? 50;
}

function formatReportDate(dateString: string): string {
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sanitizeText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/\u2192/g, "->")
    .replace(/[^\x20-\x7E\n\r\t\u00A0-\u00FF]/g, "");
}

async function loadEmbeddedImage(src?: string): Promise<EmbeddedImage | null> {
  if (!src || typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        canvas.width = Math.max(1, Math.round((img.width || 300) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 300) * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL("image/jpeg", 0.9),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generates a print-ready A4 vector clinical screening PDF report using jsPDF.
 */
export async function buildReportPdfDocument(
  report: PdfReportData,
  preloadedImage?: EmbeddedImage | null
): Promise<jsPDF> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const embedded =
    preloadedImage !== undefined
      ? preloadedImage
      : await loadEmbeddedImage(report.imageUrl);

  let y = 0;

  const drawHeaderBanner = (isFirstPage: boolean) => {
    if (isFirstPage) {
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, PAGE_W, 27, "F");
      doc.setFillColor(...TEAL);
      doc.rect(0, 27, PAGE_W, 1.5, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17);
      doc.text("DERM AI", MARGIN, 12.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(203, 213, 225);
      doc.text("Skin Analysis Clinical Screening Report", MARGIN, 19);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(94, 234, 212);
      doc.text(`REPORT ID: ${sanitizeText(report.id)}`, PAGE_W - MARGIN, 12, {
        align: "right",
      });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(203, 213, 225);
      doc.text(sanitizeText(formatReportDate(report.date)), PAGE_W - MARGIN, 18.5, {
        align: "right",
      });

      y = 36;
    } else {
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, PAGE_W, 12, "F");
      doc.setFillColor(...TEAL);
      doc.rect(0, 12, PAGE_W, 0.8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("DERM AI - Skin Analysis Report (Continued)", MARGIN, 8);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(203, 213, 225);
      doc.text(`ID: ${sanitizeText(report.id)}`, PAGE_W - MARGIN, 8, {
        align: "right",
      });
      y = 20;
    }
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > SAFE_BOTTOM_Y) {
      doc.addPage();
      drawHeaderBanner(false);
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...NAVY);
    doc.text(sanitizeText(title), MARGIN, y);
    y += 2;
    doc.setDrawColor(...TEAL);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, y, MARGIN + 24, y);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.2);
    doc.line(MARGIN + 24, y, PAGE_W - MARGIN, y);
    y += 5.5;
  };

  const drawBulletList = (items: string[], numbered = false) => {
    const textIndent = numbered ? 6.5 : 5;

    items.forEach((item, index) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(sanitizeText(item), CONTENT_W - textIndent - 2);
      const blockH = lines.length * 4.3 + 1.5;
      ensureSpace(blockH);

      doc.setFontSize(9.5);
      if (numbered) {
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...TEAL_DARK);
        doc.text(`${index + 1}.`, MARGIN + 1, y);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...SLATE_600);
      } else {
        doc.setFillColor(...TEAL);
        doc.circle(MARGIN + 1.8, y - 1.1, 0.85, "F");
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...SLATE_600);
      }

      doc.text(lines, MARGIN + textIndent, y);
      y += blockH;
    });
  };

  // --- Page 1 ---
  drawHeaderBanner(true);

  // Summary Card: Photo + Primary Diagnosis + Severity
  const summaryH = 58;
  ensureSpace(summaryH + 4);
  doc.setFillColor(...CARD_BG);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN, y, CONTENT_W, summaryH, 2.5, 2.5, "FD");

  const imgBoxSize = 48;
  const imgBoxX = MARGIN + 5;
  const imgBoxY = y + 5;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(imgBoxX, imgBoxY, imgBoxSize, imgBoxSize, 1.5, 1.5, "FD");

  if (embedded) {
    const ratio = Math.min(imgBoxSize / embedded.width, imgBoxSize / embedded.height);
    const drawW = embedded.width * ratio;
    const drawH = embedded.height * ratio;
    const dx = imgBoxX + (imgBoxSize - drawW) / 2;
    const dy = imgBoxY + (imgBoxSize - drawH) / 2;
    doc.addImage(embedded.dataUrl, "JPEG", dx, dy, drawW, drawH);
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_400);
    doc.text("Submitted Photo", imgBoxX + imgBoxSize / 2, imgBoxY + imgBoxSize / 2, {
      align: "center",
    });
  }

  const infoX = imgBoxX + imgBoxSize + 6;
  const infoW = CONTENT_W - imgBoxSize - 16;
  let infoY = y + 9;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...SLATE_400);
  doc.text("PRIMARY SCREENING FINDING", infoX, infoY);
  infoY += 5.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(...TEAL_DARK);
  const condLines = doc.splitTextToSize(sanitizeText(report.condition || "Unknown Condition"), infoW);
  doc.text(condLines.slice(0, 2), infoX, infoY);
  infoY += Math.min(2, condLines.length) * 5.2 + 1;

  if (report.description) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_600);
    const descLines = doc.splitTextToSize(sanitizeText(report.description), infoW);
    doc.text(descLines.slice(0, 2), infoX, infoY);
    infoY += Math.min(2, descLines.length) * 4.2 + 2;
  }

  const metaChips: string[] = [];
  if (typeof report.confidence === "number") {
    metaChips.push(`Confidence: ${(report.confidence * 100).toFixed(1)}%`);
  }
  if (report.modelUsed) {
    metaChips.push(
      report.modelUsed.includes("ensemble")
        ? "Model: 3-Model TTA Ensemble"
        : `Model: ${report.modelUsed}`
    );
  }
  if (typeof report.imageQuality === "number") {
    metaChips.push(`Image Quality: ${Math.round(report.imageQuality)}%`);
  }
  if (metaChips.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_800);
    doc.text(sanitizeText(metaChips.join("   |   ")), infoX, infoY);
    infoY += 6;
  }

  const riskScore = report.riskScore ?? fallbackRiskScore(report.severity);
  const sevLabel = `${report.severity || "Moderate"} Severity   |   Risk Score: ${riskScore}%`;
  const sevColor = severityRgb(report.severity);

  const barY = Math.max(infoY, y + summaryH - 13);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_800);
  doc.text(sanitizeText(sevLabel), infoX, barY);

  doc.setFillColor(226, 232, 240);
  doc.roundedRect(infoX, barY + 2, infoW, 3, 1.5, 1.5, "F");
  doc.setFillColor(...sevColor);
  doc.roundedRect(
    infoX,
    barY + 2,
    Math.max(3, (infoW * Math.min(100, Math.max(0, riskScore))) / 100),
    3,
    1.5,
    1.5,
    "F"
  );

  y += summaryH + 8;

  // Differential Possibilities
  if (Array.isArray(report.differentials) && report.differentials.length > 0) {
    drawSectionHeading("Differential Possibilities (Top Consensus Matches)");
    const diffs = report.differentials.slice(0, 3);
    diffs.forEach((diff, idx) => {
      ensureSpace(12);
      const pct = Math.max(0, Math.min(100, diff.confidence * 100));
      const label = `${idx + 1}. ${diff.name}${diff.icd ? ` (${diff.icd})` : ""}`;

      doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...(idx === 0 ? TEAL_DARK : SLATE_800));
      doc.text(sanitizeText(label), MARGIN, y);
      doc.text(`${pct.toFixed(1)}%`, PAGE_W - MARGIN, y, { align: "right" });

      y += 2;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(MARGIN, y, CONTENT_W, 2.4, 1.2, 1.2, "F");
      doc.setFillColor(...(idx === 0 ? TEAL : SLATE_400));
      doc.roundedRect(
        MARGIN,
        y,
        Math.max(2, (CONTENT_W * pct) / 100),
        2.4,
        1.2,
        1.2,
        "F"
      );
      y += 6.5;
    });
    y += 2;
  }

  // Condition Details
  const details = report.conditionDetails;
  if (details) {
    drawSectionHeading("Clinical Assessment Details");

    if (details.symptoms && details.symptoms.length > 0) {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...SLATE_800);
      doc.text("Common Symptoms", MARGIN, y);
      y += 5;
      drawBulletList(details.symptoms);
      y += 2;
    }

    if (details.causes && details.causes.length > 0) {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...SLATE_800);
      doc.text("Possible Causes", MARGIN, y);
      y += 5;
      drawBulletList(details.causes);
      y += 2;
    }

    if (details.whenToSeeDoctor) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const docLines = doc.splitTextToSize(
        sanitizeText(details.whenToSeeDoctor),
        CONTENT_W - 12
      );
      const boxH = 9 + docLines.length * 4.4;
      ensureSpace(boxH + 4);

      doc.setFillColor(...AMBER_BG);
      doc.setDrawColor(...AMBER_BORDER);
      doc.setLineWidth(0.35);
      doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 2, 2, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...AMBER_TEXT);
      doc.text("When to See a Doctor", MARGIN + 5, y + 5.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...AMBER_TEXT);
      doc.text(docLines, MARGIN + 5, y + 10.5);
      y += boxH + 5;
    }

    if (details.treatmentOptions && details.treatmentOptions.length > 0) {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...SLATE_800);
      doc.text("Treatment Options & Next Steps", MARGIN, y);
      y += 5;
      drawBulletList(details.treatmentOptions);
      y += 2;
    }
  }

  // Recommendations & Prevention
  const hasRecs = Array.isArray(report.recommendations) && report.recommendations.length > 0;
  const hasTips = Array.isArray(report.preventionTips) && report.preventionTips.length > 0;
  if (hasRecs || hasTips) {
    drawSectionHeading("Recommended Actions & Prevention");

    if (hasRecs && report.recommendations) {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...SLATE_800);
      doc.text("Immediate Steps", MARGIN, y);
      y += 5;
      drawBulletList(report.recommendations, true);
      y += 2;
    }

    if (hasTips && report.preventionTips) {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...SLATE_800);
      doc.text("Prevention Tips", MARGIN, y);
      y += 5;
      drawBulletList(report.preventionTips);
      y += 2;
    }
  }

  // Additional Information
  if (report.additionalNotes) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const noteLines = doc.splitTextToSize(
      sanitizeText(report.additionalNotes),
      CONTENT_W - 12
    );
    const noteH = 9 + noteLines.length * 4.2;
    ensureSpace(noteH + 4);

    doc.setFillColor(...BLUE_BG);
    doc.setDrawColor(...BLUE_BORDER);
    doc.setLineWidth(0.35);
    doc.roundedRect(MARGIN, y, CONTENT_W, noteH, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...BLUE_TEXT);
    doc.text("Additional Information & References", MARGIN + 5, y + 5.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...BLUE_TEXT);
    doc.text(noteLines, MARGIN + 5, y + 10.2);
    y += noteH + 5;
  }

  // Medical Disclaimer Callout
  const disclaimerText =
    "Medical Disclaimer: This report is generated by AI for educational screening support only and is not a definitive medical diagnosis. Always consult a qualified dermatologist or healthcare provider for clinical evaluation.";
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const discLines = doc.splitTextToSize(disclaimerText, CONTENT_W - 12);
  const discH = 6 + discLines.length * 4;
  ensureSpace(discH + 4);

  doc.setFillColor(...AMBER_BG);
  doc.setDrawColor(...AMBER_BORDER);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN, y, CONTENT_W, discH, 2, 2, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...AMBER_TEXT);
  doc.text(discLines, MARGIN + 5, y + 5);

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, FOOTER_Y - 4, PAGE_W - MARGIN, FOOTER_Y - 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_400);
    doc.text(
      "Derm AI - Local Dermatological Screening Assistant",
      MARGIN,
      FOOTER_Y
    );
    doc.text(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN, FOOTER_Y, {
      align: "right",
    });
  }

  return doc;
}

export async function downloadReportPdf(report: PdfReportData): Promise<void> {
  const doc = await buildReportPdfDocument(report);
  doc.save(`derm-report-${report.id}.pdf`);
}
