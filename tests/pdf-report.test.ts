// @vitest-environment node
import { describe, it, expect } from "vitest";
import { buildReportPdfDocument, type PdfReportData } from "@/lib/generate-report-pdf";

describe("Structured A4 PDF Report Generator", () => {
  const fullReport: PdfReportData = {
    id: "e7803272-d556-415b-b068-89bdf4359e7f",
    date: "2026-12-15T13:22:00.000Z",
    condition: "Psoriasis / Lichen Planus",
    description: "Detected with 66.3% confidence",
    severity: "Moderate",
    riskScore: 66,
    confidence: 0.663,
    modelUsed: "local-ensemble-v3-tta",
    imageQuality: 88,
    differentials: [
      { name: "Psoriasis / Lichen Planus", confidence: 0.663, icd: "L40.0" },
      { name: "Fungal Skin Infection (Tinea / Candidiasis)", confidence: 0.088, icd: "B35.9" },
      { name: "Cutaneous Sign of Systemic Condition", confidence: 0.065, icd: "R21" },
    ],
    conditionDetails: {
      symptoms: [
        "Well-demarcated erythematous plaques",
        "Silvery-white or violaceous scaling",
        "Possible mild pruritus, fissuring, or joint stiffness",
      ],
      causes: [
        "Immune-mediated accelerated epidermal turnover",
        "Genetic predisposition",
        "Stress, infection, or skin trauma triggers",
      ],
      whenToSeeDoctor: "Schedule an appointment with a dermatologist for proper evaluation.",
      treatmentOptions: [
        "Daily keratolytics/emollients and dermatologist evaluation for topical corticosteroids, vitamin D analogues, phototherapy, or systemic care.",
      ],
    },
    recommendations: [
      "Keep the affected area clean and dry.",
      "Avoid scratching or picking at the affected area.",
      "Schedule a follow-up with a healthcare provider.",
    ],
    preventionTips: [
      "Use sunscreen with SPF 30 or higher daily.",
      "Avoid known triggers or irritants.",
    ],
    additionalNotes:
      "ICD Code: L40.0. Differential probabilities: Fungal Skin Infection (8.8%), Cutaneous Sign of Systemic Condition (6.5%).",
  };

  it("builds a valid multi-section PDF document with full clinical details", async () => {
    const doc = await buildReportPdfDocument(fullReport, null);
    const bytes = new Uint8Array(doc.output("arraybuffer"));
    const header = new TextDecoder().decode(bytes.slice(0, 5));

    expect(header).toBe("%PDF-");
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    expect(bytes.byteLength).toBeGreaterThan(2000);
  });

  it("handles minimal/legacy reports without optional fields cleanly", async () => {
    const doc = await buildReportPdfDocument(
      {
        id: "legacy-123",
        date: "2026-12-01T10:00:00.000Z",
        condition: "Eczema",
        severity: "Low",
        recommendations: ["Moisturize daily."],
      },
      null
    );
    const bytes = new Uint8Array(doc.output("arraybuffer"));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });
});
