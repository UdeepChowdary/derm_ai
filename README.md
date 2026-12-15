# Derm AI — Skin Health Assistant

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-007ACC?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwind-css)](https://tailwindcss.com/)

A privacy-first dermatology screening assistant powered by an **unlimited local 3-model ONNX ensemble** (zero external skin-analysis API keys or rate limits), interactive differential reporting, real-time UV/AQI tracking, and structured A4 vector PDF export.

> **Medical Disclaimer:** Derm AI is built for educational skin screening and symptom tracking only. It is not a medical device and does not replace an in-person clinical evaluation by a qualified dermatologist or healthcare provider.

---

## Key Features

- **Unlimited Local 3-Model ONNX Ensemble (`/api/analyze`)**:
  - Evaluates uploaded or camera-captured photos via `onnxruntime-node` + `sharp` using 3-view batched Test-Time Augmentation (center crop, horizontal mirror, and full-frame resize) across:
    - `Pro-Coder/skin-condition-unified-v3` (ConvNeXt-Base, 25 DermNet + HAM10000 classes)
    - `Jayanth2002/dinov2-base-finetuned-SkinDisease` (DINOv2-Base, 31 ISIC + Atlas classes)
    - `LaurianeMD/vit-skin-disease` (ViT-Base, 22 clinical + normal-skin classes)
  - Projects predictions onto 28 canonical clinical classes with ICD-10 codes and Top-3 Consensus Differentials.
- **Structured A4 Clinical PDF Reports (`/report/[id]`)**: Exports print-ready multi-page vector PDFs (`jsPDF`) featuring the submitted photo, primary finding, Top-3 consensus breakdown, symptoms, causes, recommended steps, and medical disclaimer.
- **UV Index & Air Quality Tracker (`/uv`)**: Real-time environmental telemetry with geolocation + fallback providers.
- **Private On-Device History (`/history`)**: Stores reports locally inside browser IndexedDB (`idb-keyval`).
- **Accessibility Suite (`/accessibility`, `/settings`)**: Text scaling, high contrast, line/letter spacing, reduced motion, and spoken feedback controls.

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js 20+** and `npm`
- **Python 3.10+** (only needed once to export the ONNX ensemble weights)

### Setup
1. **Install Node dependencies**:
   ```bash
   npm install
   ```

2. **Export the local 3-model ONNX ensemble into `.cache/models/`** *(one-time setup, ~1.04 GB total)*:
   ```bash
   pip install torch transformers onnx onnxruntime numpy
   python scripts/export-local-model.py
   ```

3. *(Optional)* Configure environment variables for external UV / AQI keys or legacy Autoderm mode:
   ```bash
   cp .env.local.example .env.local
   ```

4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Quality Checks

```bash
npx tsc --noEmit   # TypeScript typecheck
npm run lint       # ESLint check
npm test           # Vitest suite (API routes + PDF generation + skin checks)
npm run build      # Production Next.js build
```

---

## Deployment Notes (Render vs. Vercel)

Because the full 3-model FP32 ONNX ensemble (`skin-unified-v3.onnx`, `skin-dinov2.onnx`, `skin-vit22.onnx`) totals **~1.04 GB** on disk and uses **~1.3–1.6 GB RAM** when all three sessions are loaded:

- **Recommended for full local ONNX ensemble — Render (Docker Web Service, Standard 2 GB+ plan)**:
  - Use the included `Dockerfile` with a Render **Persistent Disk** mounted at `/app/.cache/models` (or build/bake weights during image build) and set `PORT=3000`.
  - *(Note: Render Free `512 MB RAM` and Vercel Hobby `250 MB` default serverless bundle limits are too small for all 3 FP32 ONNX models in RAM at once.)*
- **Alternative for Vercel Serverless (`ANALYSIS_PROVIDER=autoderm`)**:
  - If deploying strictly to Vercel Hobby/Pro standard serverless functions, set `ANALYSIS_PROVIDER="autoderm"` and `AUTODERM_API_KEY` in Vercel Environment Variables (or package the backend container via Vercel Large Functions / external inference API).
