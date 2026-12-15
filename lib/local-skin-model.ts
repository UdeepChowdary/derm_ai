import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import * as ort from "onnxruntime-node";
import sharp from "sharp";

const execFileAsync = promisify(execFile);

export interface CanonicalConditionMeta {
  id: string;
  name: string;
  icd: string;
  readMoreUrl: string;
  domain: "lesion" | "rash" | "acne_fungal" | "general";
}

export interface LocalSkinPrediction {
  name: string;
  confidence: number;
  icd: string;
  readMoreUrl: string;
  classificationId: string;
}

export interface LocalSkinInferenceResult {
  predictions: LocalSkinPrediction[];
  fitzpatrick: number;
  model: string;
}

export class InvalidSkinImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSkinImageError";
  }
}

const PRE_RESIZE_EDGE = 256;
const INPUT_SIZE = 224;
const PIXEL_COUNT = INPUT_SIZE * INPUT_SIZE;
const TTA_VIEWS = 3;
const MIN_VALID_MODEL_BYTES = 100_000_000;

const IMAGENET_MEAN = [0.485, 0.456, 0.406] as const;
const IMAGENET_STD = [0.229, 0.224, 0.225] as const;
const VIT_MEAN = [0.5, 0.5, 0.5] as const;
const VIT_STD = [0.5, 0.5, 0.5] as const;

export const CANONICAL_CONDITIONS: Record<string, CanonicalConditionMeta> = {
  "acne-rosacea": {
    id: "acne-rosacea",
    name: "Acne / Rosacea",
    icd: "L70.0",
    readMoreUrl: "https://dermnetnz.org/topics/acne-vulgaris",
    domain: "acne_fungal",
  },
  "actinic-keratosis": {
    id: "actinic-keratosis",
    name: "Actinic Keratosis",
    icd: "L57.0",
    readMoreUrl: "https://dermnetnz.org/topics/actinic-keratosis",
    domain: "lesion",
  },
  alopecia: {
    id: "alopecia",
    name: "Alopecia / Hair & Scalp Condition",
    icd: "L65.9",
    readMoreUrl: "https://dermnetnz.org/topics/alopecia",
    domain: "general",
  },
  "atopic-dermatitis": {
    id: "atopic-dermatitis",
    name: "Atopic Dermatitis (Eczema)",
    icd: "L20.9",
    readMoreUrl: "https://dermnetnz.org/topics/atopic-dermatitis",
    domain: "rash",
  },
  "bacterial-infection": {
    id: "bacterial-infection",
    name: "Bacterial Skin Infection (Cellulitis / Impetigo)",
    icd: "L03.90",
    readMoreUrl: "https://dermnetnz.org/topics/impetigo",
    domain: "general",
  },
  "basal-cell-carcinoma": {
    id: "basal-cell-carcinoma",
    name: "Basal Cell Carcinoma (Suspected Lesion)",
    icd: "C44.91",
    readMoreUrl: "https://dermnetnz.org/topics/basal-cell-carcinoma",
    domain: "lesion",
  },
  "benign-tumors": {
    id: "benign-tumors",
    name: "Benign Skin Growth / Dermatofibroma",
    icd: "D23.9",
    readMoreUrl: "https://dermnetnz.org/topics/dermatofibroma",
    domain: "lesion",
  },
  bullous: {
    id: "bullous",
    name: "Bullous Skin Condition",
    icd: "L13.9",
    readMoreUrl: "https://dermnetnz.org/topics/blistering-skin-conditions",
    domain: "rash",
  },
  "contact-dermatitis": {
    id: "contact-dermatitis",
    name: "Contact Dermatitis",
    icd: "L25.9",
    readMoreUrl: "https://dermnetnz.org/topics/contact-dermatitis",
    domain: "rash",
  },
  "drug-eruption": {
    id: "drug-eruption",
    name: "Exanthem / Drug Eruption",
    icd: "L27.0",
    readMoreUrl: "https://dermnetnz.org/topics/drug-eruptions",
    domain: "rash",
  },
  eczema: {
    id: "eczema",
    name: "Eczema (Dermatitis)",
    icd: "L30.9",
    readMoreUrl: "https://dermnetnz.org/topics/eczema",
    domain: "rash",
  },
  "infestations-bites": {
    id: "infestations-bites",
    name: "Arthropod Bite / Cutaneous Infestation",
    icd: "B88.9",
    readMoreUrl: "https://dermnetnz.org/topics/arthropod-bites-and-stings",
    domain: "general",
  },
  lupus: {
    id: "lupus",
    name: "Cutaneous Lupus / Connective Tissue Condition",
    icd: "L93.0",
    readMoreUrl: "https://dermnetnz.org/topics/cutaneous-lupus-erythematosus",
    domain: "general",
  },
  melanoma: {
    id: "melanoma",
    name: "Melanoma (Suspected Pigmented Lesion)",
    icd: "C43.9",
    readMoreUrl: "https://dermnetnz.org/topics/melanoma",
    domain: "lesion",
  },
  moles: {
    id: "moles",
    name: "Melanocytic Nevus (Mole)",
    icd: "D22.9",
    readMoreUrl: "https://dermnetnz.org/topics/melanocytic-naevus",
    domain: "lesion",
  },
  "nail-disease": {
    id: "nail-disease",
    name: "Onychomycosis / Nail Condition",
    icd: "B35.1",
    readMoreUrl: "https://dermnetnz.org/topics/fungal-nail-infections",
    domain: "general",
  },
  "pigmentation-disorder": {
    id: "pigmentation-disorder",
    name: "Pigmentation / Photodermatosis Disorder",
    icd: "L81.9",
    readMoreUrl: "https://dermnetnz.org/topics/disorders-of-pigmentation",
    domain: "acne_fungal",
  },
  psoriasis: {
    id: "psoriasis",
    name: "Psoriasis / Lichen Planus",
    icd: "L40.0",
    readMoreUrl: "https://dermnetnz.org/topics/psoriasis",
    domain: "rash",
  },
  "seborrheic-keratoses": {
    id: "seborrheic-keratoses",
    name: "Seborrheic Keratosis / Pigmented Keratosis",
    icd: "L82.1",
    readMoreUrl: "https://dermnetnz.org/topics/seborrhoeic-keratosis",
    domain: "lesion",
  },
  "systemic-disease": {
    id: "systemic-disease",
    name: "Cutaneous Sign of Systemic Condition",
    icd: "R21",
    readMoreUrl: "https://dermnetnz.org/topics/skin-signs-of-systemic-disease",
    domain: "general",
  },
  tinea: {
    id: "tinea",
    name: "Fungal Skin Infection (Tinea / Candidiasis)",
    icd: "B35.9",
    readMoreUrl: "https://dermnetnz.org/topics/tinea",
    domain: "acne_fungal",
  },
  "unknown-normal": {
    id: "unknown-normal",
    name: "Normal Skin / Unclassified",
    icd: "Z00.00",
    readMoreUrl: "https://dermnetnz.org/topics/normal-skin",
    domain: "acne_fungal",
  },
  urticaria: {
    id: "urticaria",
    name: "Urticaria (Hives)",
    icd: "L50.9",
    readMoreUrl: "https://dermnetnz.org/topics/urticaria-an-overview",
    domain: "rash",
  },
  "vascular-tumors": {
    id: "vascular-tumors",
    name: "Vascular Skin Lesion",
    icd: "D18.01",
    readMoreUrl: "https://dermnetnz.org/topics/vascular-lesions",
    domain: "lesion",
  },
  vasculitis: {
    id: "vasculitis",
    name: "Cutaneous Vasculitis",
    icd: "L95.9",
    readMoreUrl: "https://dermnetnz.org/topics/cutaneous-vasculitis",
    domain: "rash",
  },
  vitiligo: {
    id: "vitiligo",
    name: "Vitiligo",
    icd: "L80",
    readMoreUrl: "https://dermnetnz.org/topics/vitiligo",
    domain: "acne_fungal",
  },
  "viral-mucocutaneous": {
    id: "viral-mucocutaneous",
    name: "Viral Skin Lesion (Herpes / HPV)",
    icd: "B00.9",
    readMoreUrl: "https://dermnetnz.org/topics/herpes-simplex",
    domain: "general",
  },
  warts: {
    id: "warts",
    name: "Viral Warts / Molluscum Contagiosum",
    icd: "B07.9",
    readMoreUrl: "https://dermnetnz.org/topics/viral-wart",
    domain: "acne_fungal",
  },
};

// Index-to-canonical mapping for Pro-Coder/skin-condition-unified-v3 (25 classes)
const PRO_CODER_MAP: readonly string[] = [
  "acne-rosacea",
  "atopic-dermatitis",
  "bullous",
  "bacterial-infection",
  "eczema",
  "drug-eruption",
  "alopecia",
  "viral-mucocutaneous",
  "pigmentation-disorder",
  "lupus",
  "nail-disease",
  "contact-dermatitis",
  "psoriasis",
  "infestations-bites",
  "seborrheic-keratoses",
  "systemic-disease",
  "tinea",
  "urticaria",
  "vascular-tumors",
  "vasculitis",
  "warts",
  "melanoma",
  "moles",
  "actinic-keratosis",
  "basal-cell-carcinoma",
];

// Index-to-canonical mapping for Jayanth2002/dinov2-base-finetuned-SkinDisease (31 classes)
const DINOV2_MAP: readonly string[] = [
  "basal-cell-carcinoma", // 0 Basal Cell Carcinoma
  "systemic-disease", // 1 Darier_s Disease
  "bullous", // 2 Epidermolysis Bullosa Pruriginosa
  "bullous", // 3 Hailey-Hailey Disease
  "viral-mucocutaneous", // 4 Herpes Simplex
  "bacterial-infection", // 5 Impetigo
  "infestations-bites", // 6 Larva Migrans
  "bacterial-infection", // 7 Leprosy Borderline
  "bacterial-infection", // 8 Leprosy Lepromatous
  "bacterial-infection", // 9 Leprosy Tuberculoid
  "psoriasis", // 10 Lichen Planus
  "lupus", // 11 Lupus Erythematosus Chronicus Discoides
  "melanoma", // 12 Melanoma
  "warts", // 13 Molluscum Contagiosum
  "systemic-disease", // 14 Mycosis Fungoides
  "benign-tumors", // 15 Neurofibromatosis
  "pigmentation-disorder", // 16 Papilomatosis Confluentes And Reticulate
  "infestations-bites", // 17 Pediculosis Capitis
  "psoriasis", // 18 Pityriasis Rosea
  "actinic-keratosis", // 19 Porokeratosis Actinic
  "psoriasis", // 20 Psoriasis
  "tinea", // 21 Tinea Corporis
  "tinea", // 22 Tinea Nigra
  "infestations-bites", // 23 Tungiasis
  "actinic-keratosis", // 24 actinic keratosis
  "benign-tumors", // 25 dermatofibroma
  "moles", // 26 nevus
  "seborrheic-keratoses", // 27 pigmented benign keratosis
  "seborrheic-keratoses", // 28 seborrheic keratosis
  "basal-cell-carcinoma", // 29 squamous cell carcinoma
  "vascular-tumors", // 30 vascular lesion
];

// Index-to-canonical mapping for LaurianeMD/vit-skin-disease (22 classes)
const VIT22_MAP: readonly string[] = [
  "acne-rosacea", // 0 Acne
  "actinic-keratosis", // 1 Actinic Keratosis
  "benign-tumors", // 2 Benign Tumors
  "bullous", // 3 Bullous
  "tinea", // 4 Candidiasis
  "drug-eruption", // 5 Drug Eruption
  "eczema", // 6 Eczema
  "infestations-bites", // 7 Infestations Bites
  "psoriasis", // 8 Lichen
  "lupus", // 9 Lupus
  "moles", // 10 Moles
  "psoriasis", // 11 Psoriasis
  "acne-rosacea", // 12 Rosacea
  "seborrheic-keratoses", // 13 Seborrh Keratoses
  "melanoma", // 14 Skin Cancer
  "pigmentation-disorder", // 15 Sun Sunlight Damage
  "tinea", // 16 Tinea
  "unknown-normal", // 17 Unknown Normal
  "vascular-tumors", // 18 Vascular Tumors
  "vasculitis", // 19 Vasculitis
  "vitiligo", // 20 Vitiligo
  "warts", // 21 Warts
];

const MODEL_SPECS = [
  { key: "convnext", filename: "skin-unified-v3.onnx" },
  { key: "dinov2", filename: "skin-dinov2.onnx" },
  { key: "vit22", filename: "skin-vit22.onnx" },
] as const;

interface EnsembleSessions {
  convnext: ort.InferenceSession;
  dinov2: ort.InferenceSession;
  vit22: ort.InferenceSession;
}

const globalForModel = globalThis as typeof globalThis & {
  __dermAiEnsembleSessionsPromise?: Promise<EnsembleSessions>;
};

export function getModelDir(): string {
  return (
    process.env.LOCAL_SKIN_MODEL_DIR ||
    path.join(process.cwd(), ".cache", "models")
  );
}

async function ensureEnsembleModels(): Promise<EnsembleSessions> {
  const modelDir = getModelDir();
  const missing = MODEL_SPECS.filter(({ filename }) => {
    const p = path.join(modelDir, filename);
    return !fs.existsSync(p) || fs.statSync(p).size < MIN_VALID_MODEL_BYTES;
  });

  if (missing.length > 0) {
    const exportScript = path.join(
      process.cwd(),
      "scripts",
      "export-local-model.py"
    );
    if (fs.existsSync(exportScript)) {
      await execFileAsync("python", [exportScript], {
        cwd: process.cwd(),
        timeout: 600_000,
      });
    }
  }

  for (const { filename } of MODEL_SPECS) {
    const p = path.join(modelDir, filename);
    if (!fs.existsSync(p) || fs.statSync(p).size < MIN_VALID_MODEL_BYTES) {
      throw new Error(
        `Local ONNX model missing at ${p}. Run "python scripts/export-local-model.py" to prepare ensemble weights.`
      );
    }
  }

  const convnext = await ort.InferenceSession.create(
    path.join(modelDir, "skin-unified-v3.onnx")
  );
  const dinov2 = await ort.InferenceSession.create(
    path.join(modelDir, "skin-dinov2.onnx")
  );
  const vit22 = await ort.InferenceSession.create(
    path.join(modelDir, "skin-vit22.onnx")
  );

  return { convnext, dinov2, vit22 };
}

function getSessions(): Promise<EnsembleSessions> {
  if (!globalForModel.__dermAiEnsembleSessionsPromise) {
    globalForModel.__dermAiEnsembleSessionsPromise = ensureEnsembleModels().catch(
      (err) => {
        globalForModel.__dermAiEnsembleSessionsPromise = undefined;
        throw err;
      }
    );
  }
  return globalForModel.__dermAiEnsembleSessionsPromise;
}

function softmaxMeanAcrossBatch(
  logits: Float32Array,
  batchSize: number,
  numClasses: number
): number[] {
  const meanProbs = new Array<number>(numClasses).fill(0);

  for (let b = 0; b < batchSize; b++) {
    const offset = b * numClasses;
    let max = -Infinity;
    for (let c = 0; c < numClasses; c++) {
      const val = logits[offset + c];
      if (val > max) max = val;
    }
    let sum = 0;
    const exps = new Array<number>(numClasses);
    for (let c = 0; c < numClasses; c++) {
      const e = Math.exp(logits[offset + c] - max);
      exps[c] = e;
      sum += e;
    }
    if (sum > 0) {
      for (let c = 0; c < numClasses; c++) {
        meanProbs[c] += exps[c] / sum / batchSize;
      }
    }
  }

  return meanProbs;
}

function estimateFitzpatrickFromLuminance(avgLuminance: number): number {
  if (avgLuminance >= 205) return 1;
  if (avgLuminance >= 175) return 2;
  if (avgLuminance >= 145) return 3;
  if (avgLuminance >= 115) return 4;
  if (avgLuminance >= 85) return 5;
  return 6;
}

function fillViewTensors(
  rgb: Buffer,
  viewIndex: number,
  imagenetOut: Float32Array,
  vitOut: Float32Array
): number {
  const baseOffset = viewIndex * 3 * PIXEL_COUNT;
  let luminanceSum = 0;

  for (let i = 0; i < PIXEL_COUNT; i++) {
    const src = i * 3;
    const r = rgb[src] / 255;
    const g = rgb[src + 1] / 255;
    const b = rgb[src + 2] / 255;

    luminanceSum += (0.299 * rgb[src] + 0.587 * rgb[src + 1] + 0.114 * rgb[src + 2]);

    imagenetOut[baseOffset + i] = (r - IMAGENET_MEAN[0]) / IMAGENET_STD[0];
    imagenetOut[baseOffset + PIXEL_COUNT + i] =
      (g - IMAGENET_MEAN[1]) / IMAGENET_STD[1];
    imagenetOut[baseOffset + 2 * PIXEL_COUNT + i] =
      (b - IMAGENET_MEAN[2]) / IMAGENET_STD[2];

    vitOut[baseOffset + i] = (r - VIT_MEAN[0]) / VIT_STD[0];
    vitOut[baseOffset + PIXEL_COUNT + i] = (g - VIT_MEAN[1]) / VIT_STD[1];
    vitOut[baseOffset + 2 * PIXEL_COUNT + i] = (b - VIT_MEAN[2]) / VIT_STD[2];
  }

  return luminanceSum / PIXEL_COUNT;
}

async function preprocessTtaBatch(imageBuffer: Buffer): Promise<{
  imagenetBatch: Float32Array;
  vitBatch: Float32Array;
  fitzpatrick: number;
}> {
  if (!imageBuffer || imageBuffer.length === 0) {
    throw new InvalidSkinImageError("Uploaded image file is empty");
  }

  let view0: Buffer;
  let view1: Buffer;
  let view2: Buffer;

  try {
    const base = sharp(imageBuffer).rotate().removeAlpha();

    // View 0: Bicubic resize shortest_edge=256 then center-crop 224x224
    const resized = await base
      .clone()
      .resize(PRE_RESIZE_EDGE, PRE_RESIZE_EDGE, {
        fit: "outside",
        kernel: sharp.kernel.cubic,
      })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const left = Math.max(0, Math.floor((resized.info.width - INPUT_SIZE) / 2));
    const top = Math.max(0, Math.floor((resized.info.height - INPUT_SIZE) / 2));

    const centerSharp = sharp(resized.data, {
      raw: {
        width: resized.info.width,
        height: resized.info.height,
        channels: resized.info.channels,
      },
    }).extract({ left, top, width: INPUT_SIZE, height: INPUT_SIZE });

    const croppedOut = await centerSharp
      .clone()
      .raw()
      .toBuffer({ resolveWithObject: true });

    if (
      croppedOut.info.width !== INPUT_SIZE ||
      croppedOut.info.height !== INPUT_SIZE ||
      croppedOut.info.channels !== 3
    ) {
      throw new InvalidSkinImageError(
        "Image could not be normalized to 224x224 RGB format"
      );
    }

    view0 = croppedOut.data;
    // View 1: Horizontal mirror of center crop
    view1 = await centerSharp.clone().flop().raw().toBuffer();
    // View 2: Full-frame resize (captures off-center lesions)
    view2 = await base
      .clone()
      .resize(INPUT_SIZE, INPUT_SIZE, {
        fit: "fill",
        kernel: sharp.kernel.cubic,
      })
      .raw()
      .toBuffer();
  } catch (err) {
    if (err instanceof InvalidSkinImageError) throw err;
    throw new InvalidSkinImageError(
      err instanceof Error
        ? `Invalid or unsupported image file: ${err.message}`
        : "Invalid or unsupported image file"
    );
  }

  const imagenetBatch = new Float32Array(TTA_VIEWS * 3 * PIXEL_COUNT);
  const vitBatch = new Float32Array(TTA_VIEWS * 3 * PIXEL_COUNT);

  const avgLum = fillViewTensors(view0, 0, imagenetBatch, vitBatch);
  fillViewTensors(view1, 1, imagenetBatch, vitBatch);
  fillViewTensors(view2, 2, imagenetBatch, vitBatch);

  return {
    imagenetBatch,
    vitBatch,
    fitzpatrick: estimateFitzpatrickFromLuminance(avgLum),
  };
}

function projectToCanonical(
  probs: number[],
  classMap: readonly string[]
): Record<string, number> {
  const result: Record<string, number> = {};
  for (let i = 0; i < probs.length; i++) {
    const cid = classMap[i] ?? "systemic-disease";
    result[cid] = (result[cid] ?? 0) + probs[i];
  }
  return result;
}

async function runBatch(
  session: ort.InferenceSession,
  batchData: Float32Array,
  numClasses: number
): Promise<number[]> {
  const inputName = session.inputNames[0] || "pixel_values";
  const outputName = session.outputNames[0] || "logits";
  const tensor = new ort.Tensor("float32", batchData, [
    TTA_VIEWS,
    3,
    INPUT_SIZE,
    INPUT_SIZE,
  ]);
  const outputs = await session.run({ [inputName]: tensor });
  const outputTensor = outputs[outputName];
  if (!outputTensor?.data) {
    throw new Error("ONNX session produced no output tensor");
  }
  return softmaxMeanAcrossBatch(
    outputTensor.data as Float32Array,
    TTA_VIEWS,
    numClasses
  );
}

/**
 * Runs batched 3-view Test-Time Augmentation (TTA) across the 3 local ONNX models:
 * - Pro-Coder/skin-condition-unified-v3 (25 DermNet + HAM10000 classes)
 * - Jayanth2002/dinov2-base-finetuned-SkinDisease (31 ISIC + Atlas classes)
 * - LaurianeMD/vit-skin-disease (22 clinical classes incl. Acne & Normal Skin)
 */
export async function analyzeSkinWithLocalModel(
  imageBuffer: Buffer,
  topK = 5
): Promise<LocalSkinInferenceResult> {
  const { imagenetBatch, vitBatch, fitzpatrick } =
    await preprocessTtaBatch(imageBuffer);
  const sessions = await getSessions();

  const pConvnext = await runBatch(
    sessions.convnext,
    imagenetBatch,
    PRO_CODER_MAP.length
  );
  const pDinov2 = await runBatch(
    sessions.dinov2,
    imagenetBatch,
    DINOV2_MAP.length
  );
  const pVit22 = await runBatch(sessions.vit22, vitBatch, VIT22_MAP.length);

  const cConvnext = projectToCanonical(pConvnext, PRO_CODER_MAP);
  const cDinov2 = projectToCanonical(pDinov2, DINOV2_MAP);
  const cVit22 = projectToCanonical(pVit22, VIT22_MAP);

  const allCids = new Set([
    ...Object.keys(cConvnext),
    ...Object.keys(cDinov2),
    ...Object.keys(cVit22),
  ]);

  const fusedScores: Record<string, number> = {};
  let totalScore = 0;

  for (const cid of allCids) {
    const vPc = cConvnext[cid] ?? 0;
    const vJd = cDinov2[cid] ?? 0;
    const vLm = cVit22[cid] ?? 0;

    const domain = CANONICAL_CONDITIONS[cid]?.domain ?? "general";
    let score: number;
    if (domain === "lesion") {
      score = 0.25 * vPc + 0.5 * vJd + 0.25 * vLm;
    } else if (domain === "rash") {
      score = 0.55 * vPc + 0.15 * vJd + 0.3 * vLm;
    } else if (domain === "acne_fungal") {
      score = 0.4 * vPc + 0.15 * vJd + 0.45 * vLm;
    } else {
      score = 0.45 * vPc + 0.2 * vJd + 0.35 * vLm;
    }

    const consensusVotes =
      (vPc >= 0.15 ? 1 : 0) + (vJd >= 0.15 ? 1 : 0) + (vLm >= 0.15 ? 1 : 0);
    if (consensusVotes >= 2) {
      score *= 1.15;
    }

    fusedScores[cid] = score;
    totalScore += score;
  }

  const normDenom = totalScore > 0 ? totalScore : 1;
  const ranked: LocalSkinPrediction[] = Object.entries(fusedScores)
    .map(([cid, rawScore]) => {
      const meta = CANONICAL_CONDITIONS[cid] ?? {
        id: cid,
        name: cid,
        icd: "L98.9",
        readMoreUrl: "https://dermnetnz.org/topics",
        domain: "general" as const,
      };
      return {
        name: meta.name,
        confidence: rawScore / normDenom,
        icd: meta.icd,
        readMoreUrl: meta.readMoreUrl,
        classificationId: meta.id,
      };
    })
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, topK);

  return {
    predictions: ranked,
    fitzpatrick,
    model: "local-ensemble-v3-tta",
  };
}
