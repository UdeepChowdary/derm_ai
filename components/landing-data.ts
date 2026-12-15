export type ConditionCategory =
  | "all"
  | "inflammatory"
  | "infectious"
  | "pigmented"
  | "acne_appendage"

export interface ConditionCatalogItem {
  name: string
  icd: string
  category: Exclude<ConditionCategory, "all">
  clue: string
}

export const CONDITION_CATEGORIES: ReadonlyArray<{
  id: ConditionCategory
  label: string
}> = [
  { id: "all", label: "All Categories" },
  { id: "inflammatory", label: "Inflammatory" },
  { id: "pigmented", label: "Pigmented & Sun" },
  { id: "infectious", label: "Infectious" },
  { id: "acne_appendage", label: "Acne, Hair & Nails" },
]

export const CONDITION_CATALOG: readonly ConditionCatalogItem[] = [
  {
    name: "Psoriasis / Lichen Planus",
    icd: "L40.0",
    category: "inflammatory",
    clue: "Well-demarcated erythematous plaques with silvery-white scale",
  },
  {
    name: "Atopic Dermatitis (Eczema)",
    icd: "L20.9",
    category: "inflammatory",
    clue: "Dry, itchy flexural patches with skin barrier irritation",
  },
  {
    name: "Contact Dermatitis",
    icd: "L25.9",
    category: "inflammatory",
    clue: "Localized itchy rash matching allergen or irritant exposure",
  },
  {
    name: "Urticaria (Hives)",
    icd: "L50.9",
    category: "inflammatory",
    clue: "Transient raised wheals with surrounding redness and pruritus",
  },
  {
    name: "Bullous Skin Condition",
    icd: "L13.9",
    category: "inflammatory",
    clue: "Fluid-filled blisters or fragile superficial skin erosions",
  },
  {
    name: "Cutaneous Vasculitis",
    icd: "L95.9",
    category: "inflammatory",
    clue: "Non-blanching palpable purpura or clustered petechiae",
  },
  {
    name: "Cutaneous Lupus",
    icd: "L93.0",
    category: "inflammatory",
    clue: "Photosensitive discoid or malar plaques aggravated by UV",
  },
  {
    name: "Melanoma (Suspected Lesion)",
    icd: "C43.9",
    category: "pigmented",
    clue: "Asymmetric dark macule with irregular borders or evolving color",
  },
  {
    name: "Basal Cell Carcinoma",
    icd: "C44.91",
    category: "pigmented",
    clue: "Pearly rolled-border papule or non-healing crusted spot",
  },
  {
    name: "Actinic Keratosis",
    icd: "L57.0",
    category: "pigmented",
    clue: "Rough, gritty sun-exposed scaly patch on face, scalp, or hands",
  },
  {
    name: "Melanocytic Nevus (Mole)",
    icd: "D22.9",
    category: "pigmented",
    clue: "Uniformly bordered pigmented spot tracked for ABCDE stability",
  },
  {
    name: "Seborrheic Keratosis",
    icd: "L82.1",
    category: "pigmented",
    clue: "Waxy, stuck-on tan or brown benign epidermal plaque",
  },
  {
    name: "Vitiligo",
    icd: "L80",
    category: "pigmented",
    clue: "Well-defined chalk-white depigmented skin patches",
  },
  {
    name: "Fungal Skin Infection (Tinea)",
    icd: "B35.9",
    category: "infectious",
    clue: "Annular scaly ring with an active raised border and central clearing",
  },
  {
    name: "Bacterial Infection (Cellulitis)",
    icd: "L03.90",
    category: "infectious",
    clue: "Warm erythematous swelling or honey-crusted superficial plaques",
  },
  {
    name: "Viral Warts / Molluscum",
    icd: "B07.9",
    category: "infectious",
    clue: "Discrete rough hyperkeratotic papules or smooth dome lesions",
  },
  {
    name: "Viral Lesion (Herpes / HPV)",
    icd: "B00.9",
    category: "infectious",
    clue: "Grouped vesicles on erythematous base or mucocutaneous papules",
  },
  {
    name: "Arthropod Bite / Infestation",
    icd: "B88.9",
    category: "infectious",
    clue: "Clustered pruritic papules or bite reactions",
  },
  {
    name: "Acne / Rosacea",
    icd: "L70.0",
    category: "acne_appendage",
    clue: "Comedones, inflamed papules, pustules, or central flushing",
  },
  {
    name: "Alopecia / Hair Condition",
    icd: "L65.9",
    category: "acne_appendage",
    clue: "Localized patchy thinning or scalp follicular inflammation",
  },
  {
    name: "Onychomycosis / Nail Disease",
    icd: "B35.1",
    category: "acne_appendage",
    clue: "Thickened, discolored, or brittle nail plate changes",
  },
]

export const ENSEMBLE_MODELS = [
  {
    name: "ConvNeXt-Base",
    source: "Pro-Coder · 25 Classes",
    specialty: "Inflammatory Rashes & DermNet",
    highlights: ["Psoriasis & Eczema", "Contact Dermatitis", "Urticaria & Bullous"],
    weightLabel: "Rash Specialist",
  },
  {
    name: "DINOv2-Base",
    source: "Jayanth2002 · 31 Classes",
    specialty: "Pigmented Lesions & Atlas",
    highlights: ["Melanoma & BCC", "Nevi & Keratoses", "Tinea & Bacterial"],
    weightLabel: "Lesion Specialist",
  },
  {
    name: "ViT-Base",
    source: "LaurianeMD · 22 Classes",
    specialty: "Acne, Normal Skin & Clinical",
    highlights: ["Acne & Rosacea", "Normal / Unclassified", "Vitiligo & Warts"],
    weightLabel: "Clinical Balance",
  },
] as const

export const ABCDE_GUIDE = [
  {
    letter: "A",
    title: "Asymmetry",
    summary: "One half of a mole or spot does not match the other half in shape.",
    action: "Benign spots tend to remain visually balanced when divided down the center.",
  },
  {
    letter: "B",
    title: "Border",
    summary: "Edges look irregular, scalloped, notched, or blurred rather than crisp.",
    action: "Check well-lit close-ups around the outer perimeter for jagged contours.",
  },
  {
    letter: "C",
    title: "Color",
    summary: "Multiple shades appear together (tan, brown, black, red, white, or blue).",
    action: "Note new color blotches even inside a lesion that used to look uniform.",
  },
  {
    letter: "D",
    title: "Diameter",
    summary: "Spots larger than 6 mm across (about a pencil eraser), though some start smaller.",
    action: "Include gentle scale context in photos when monitoring spot size over time.",
  },
  {
    letter: "E",
    title: "Evolving",
    summary: "Any recent change in size, shape, height, color, itching, crusting, or bleeding.",
    action: "Save scans to History to track subtle visual changes across weeks.",
  },
] as const

export const LANDING_FAQS = [
  {
    question: "Are my skin photos sent to third-party paid AI APIs?",
    answer:
      "No. By default Derm AI runs our 3-model ONNX ensemble directly on your Next.js server with zero external API keys, rate limits, or third-party AI image quotas. Your saved reports stay in your own browser's IndexedDB storage.",
  },
  {
    question: "Why does Derm AI use three models instead of one?",
    answer:
      "Public dermatology checkpoints each have strengths and blind spots: ConvNeXt excels on inflammatory rashes like psoriasis and eczema, DINOv2 excels on pigmented lesions and atlas conditions, and ViT covers facial acne and normal-skin calibration. Combining multi-crop Test-Time Augmentation (TTA) across all three produces a much steadier Top-3 differential consensus.",
  },
  {
    question: "How can I get the most reliable screening result from a photo?",
    answer:
      "Take a sharp, well-lit close-up in indirect daylight centered on the skin area, and crop out clothing, background clutter, or webpage watermarks/text banners before uploading.",
  },
  {
    question: "What does the downloaded PDF report include?",
    answer:
      "Clicking Share with Healthcare Provider -> Share as PDF builds a clean multi-page A4 vector PDF containing your uploaded image thumbnail, primary screening finding, severity risk bar, Top-3 consensus possibilities with ICD-10 codes, symptoms, causes, recommended steps, and medical disclaimer.",
  },
  {
    question: "Does Derm AI provide an official medical diagnosis?",
    answer:
      "No. Derm AI is built for educational skin screening, symptom preparation, and UV/skin-history tracking. Always consult a board-certified dermatologist or qualified physician for an in-person examination and diagnosis.",
  },
] as const
