// Import TensorFlow.js and face detection
import * as tf from '@tensorflow/tfjs-core';
import * as faceLandmarksDetection from '@tensorflow-models/face-landmarks-detection';

import '@tensorflow/tfjs-backend-webgl';

if (typeof window !== 'undefined') {
  (window as unknown as { tf: typeof tf }).tf = tf;
}

// Initialize face detection model
let faceDetector: faceLandmarksDetection.FaceLandmarksDetector | null = null;

// Flag to track if we've attempted to load the model
let modelLoadAttempted = false;

// Type guard to check if result is SkinAnalysisResult
export function isSkinAnalysisResult(result: AnalysisResult): result is SkinAnalysisResult {
  return !('isNonSkinImage' in result) && 'condition' in result;
}

// Type guard to check if result is NonSkinImageResult
export function isNonSkinImageResult(result: AnalysisResult): result is NonSkinImageResult {
  return 'isNonSkinImage' in result && result.isNonSkinImage === true;
}

// Type guard to check if result is SkinDetectionWarning
export function isSkinDetectionWarning(result: AnalysisResult): result is SkinDetectionWarning {
  return 'isNonSkinImage' in result && result.isNonSkinImage === false;
}

export type DifferentialPrediction = {
  name: string
  confidence: number
  icd: string
  readMoreUrl?: string
  classificationId?: string
}

export type SkinAnalysisResult = {
  id: string
  condition: string
  description: string
  severity: 'Low' | 'Moderate' | 'High'
  riskScore: number
  confidence: number
  differentials?: DifferentialPrediction[]
  modelUsed?: string
  recommendations: string[]
  conditionDetails: {
    symptoms: string[]
    causes: string[]
    whenToSeeDoctor: string
    treatmentOptions: string[]
  }
  preventionTips: string[]
  additionalNotes: string
  warning?: string
}

export type AutoDermPrediction = {
  name: string
  confidence: number
  icd: string
  readMoreUrl: string
  classificationId: string
}

export type AutoDermResponse = {
  success: boolean
  message: string
  id: string
  predictions: AutoDermPrediction[]
  fitzpatrick: number
  anonymous?: {
    confidence: number
    prediction: boolean
  }
}

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

// Constants
const API_URL = '/api/analyze';
const MODEL = 'autoderm_v2_2';
const LANGUAGE = 'en';

// Mock data for development when API key is not available
const mockAnalysisResults: SkinAnalysisResult[] = [
  {
    id: generateUUID(),
    condition: "Acne Vulgaris",
    description: "Inflammatory skin condition characterized by pimples, blackheads, and whiteheads.",
    severity: "Moderate",
    riskScore: 65,
    confidence: 0.85,
    recommendations: [
      "Keep the affected area clean",
      "Avoid touching or picking at the pimples",
      "Use non-comedogenic skincare products",
      "Consider consulting a dermatologist"
    ],
    conditionDetails: {
      symptoms: ["Pimples", "Blackheads", "Whiteheads", "Inflammation"],
      causes: ["Hormonal changes", "Bacteria", "Excess oil production"],
      whenToSeeDoctor: "If acne is severe or not responding to treatment",
      treatmentOptions: ["Topical treatments", "Oral medications", "Lifestyle changes"]
    },
    preventionTips: [
      "Maintain good skin hygiene",
      "Use non-comedogenic products",
      "Avoid touching face frequently"
    ],
    additionalNotes: "Common in teenagers and young adults"
  },
  {
    id: generateUUID(),
    condition: "Eczema (Atopic Dermatitis)",
    description: "Chronic inflammatory skin condition causing itchy, red, and cracked skin.",
    severity: "Moderate",
    riskScore: 50,
    confidence: 0.35,
    recommendations: [
      "Moisturize skin frequently with fragrance-free cream",
      "Take short, lukewarm showers",
      "Use gentle, fragrance-free soaps and detergents"
    ],
    conditionDetails: {
      symptoms: ["Dry skin", "Itching", "Red to brownish-gray patches", "Small, raised bumps"],
      causes: ["Genetic factors", "Abnormal immune response", "Environmental triggers", "Skin barrier defects"],
      whenToSeeDoctor: "If the rash is severe, infected, or not responding to over-the-counter treatments",
      treatmentOptions: ["Moisturizers", "Topical corticosteroids", "Antihistamines", "Immunosuppressants"]
    },
    preventionTips: [
      "Moisturize at least twice a day",
      "Identify and avoid triggers that worsen the rash",
      "Take shorter showers or baths",
      "Use a humidifier in dry or cold weather"
    ],
    additionalNotes: "Eczema often occurs in people who also have hay fever or asthma. It's a chronic condition that can be managed with proper treatment."
  },
  {
    id: generateUUID(),
    condition: "Psoriasis",
    description: "Autoimmune condition causing rapid buildup of skin cells, resulting in scaling and inflammation.",
    severity: "High",
    riskScore: 100,
    confidence: 0.88,
    recommendations: [
      "Keep skin moisturized with thick creams",
      "Try over-the-counter coal tar or salicylic acid products",
      "Consider phototherapy under medical supervision"
    ],
    conditionDetails: {
      symptoms: ["Red patches of skin with thick, silvery scales", "Dry, cracked skin that may bleed", "Itching, burning, or soreness"],
      causes: ["Overactive immune system", "Genetic predisposition", "Environmental triggers"],
      whenToSeeDoctor: "If symptoms are severe, widespread, or not improving with treatment",
      treatmentOptions: ["Topical treatments", "Light therapy", "Oral or injected medications", "Biologics"]
    },
    preventionTips: [
      "Keep skin moisturized",
      "Avoid known triggers (stress, smoking, alcohol, skin injuries)",
      "Get regular, moderate sunlight exposure",
      "Maintain a healthy weight and diet"
    ],
    additionalNotes: "Psoriasis is a chronic condition that can go through cycles of flare-ups and remission. It's not contagious but can be hereditary."
  }
];

interface ConditionGuidance {
  symptoms: string[];
  causes: string[];
  treatmentOptions: string[];
  preventionTips?: string[];
  isBenignOrNormal?: boolean;
}

const CONDITION_GUIDANCE_MAP: Record<string, ConditionGuidance> = {
  "unknown-normal": {
    symptoms: ["Skin surface appears uniform without a strong lesion pattern", "No obvious acute inflammatory lesion flagged"],
    causes: ["Normal skin variation, lighting differences, or mild non-specific redness"],
    treatmentOptions: ["Routine gentle cleansing, daily moisturizing, and broad-spectrum SPF 30+ sun protection."],
    isBenignOrNormal: true,
  },
  "acne-rosacea": {
    symptoms: ["Comedones, inflamed papules, or pustules", "Facial flushing or persistent central redness", "Localized tenderness or visible small vessels"],
    causes: ["Follicular hyperkeratinization and excess sebum", "Neurovascular dysregulation and Cutibacterium acnes", "UV, heat, or hormonal triggers"],
    treatmentOptions: ["Gentle non-comedogenic cleanser, mineral SPF, and dermatologist-guided benzoyl peroxide, azelaic acid, or topical retinoids."],
  },
  "atopic-dermatitis": {
    symptoms: ["Dry, itchy, erythematous flexural or patchy plaques", "Skin barrier irritation, scaling, or excoriations"],
    causes: ["Skin barrier impairment (filaggrin deficiency)", "Immune hyper-reactivity and environmental allergens"],
    treatmentOptions: ["Frequent fragrance-free emollients, lukewarm gentle bathing, and prescribed topical anti-inflammatory creams."],
  },
  "bullous": {
    symptoms: ["Fluid-filled blisters (vesicles or bullae)", "Fragile skin erosions, crusting, or surrounding erythema"],
    causes: ["Autoimmune blistering disorders, severe friction, infection, or drug reactions"],
    treatmentOptions: ["Avoid rupturing blisters cleanly and seek prompt dermatologist evaluation for diagnostic biopsy and targeted therapy."],
  },
  "bacterial-infection": {
    symptoms: ["Warm, erythematous, swollen skin or honey-colored crusting", "Localized tenderness, oozing, or expanding borders"],
    causes: ["Superficial bacterial entry (Staphylococcus or Streptococcus) through minor breaks in the skin barrier"],
    treatmentOptions: ["Prompt clinician assessment for appropriate topical or oral antibiotic therapy; monitor for spreading warmth or fever."],
  },
  "eczema": {
    symptoms: ["Dry, itchy, erythematous patches", "Skin barrier irritation or scaling", "Possible fissuring during flares"],
    causes: ["Skin barrier dysfunction", "Immune hyper-reactivity", "Environmental triggers, allergens, or dry air"],
    treatmentOptions: ["Fragrance-free barrier emollients, trigger avoidance, and topical anti-inflammatory therapy if prescribed."],
  },
  "drug-eruption": {
    symptoms: ["Widespread symmetric erythematous macules or papules", "Acute onset of pruritic rash"],
    causes: ["Cutaneous hypersensitivity reaction to a newly started or adjusted medication or supplement"],
    treatmentOptions: ["Consult your prescribing clinician promptly before stopping essential medications; seek urgent care if mucosal soreness, blisters, or fever develop."],
  },
  "alopecia": {
    symptoms: ["Localized or diffuse thinning or well-demarcated patches of hair loss", "Possible mild scalp scaling or follicular changes"],
    causes: ["Androgenetic, autoimmune (alopecia areata), stress-induced (telogen effluvium), or scalp inflammatory factors"],
    treatmentOptions: ["Dermatologist evaluation (trichoscopy and targeted lab work) to guide topical, intralesional, or systemic therapy."],
  },
  "viral-mucocutaneous": {
    symptoms: ["Grouped vesicles on an erythematous base or discrete hyperkeratotic papules", "Possible localized tingling, burning, or tenderness"],
    causes: ["Cutaneous viral infection (HSV, VZV, or HPV) reactivated or transmitted via direct skin contact"],
    treatmentOptions: ["Keep the area clean, avoid touching or sharing towels, and consult a healthcare provider for early antiviral or targeted therapy."],
  },
  "pigmentation-disorder": {
    symptoms: ["Hypopigmented (lighter) or hyperpigmented (darker) skin patches", "Well-defined or mottled pigment irregularity"],
    causes: ["Melanocyte dysfunction, autoimmune pigment loss (vitiligo), post-inflammatory hyperpigmentation, or melasma"],
    treatmentOptions: ["Strict daily broad-spectrum SPF 50+ sun protection and dermatologist evaluation for pigment-regulating topical therapy."],
  },
  "lupus": {
    symptoms: ["Photosensitive erythematous plaques (malar or discoid)", "Central atrophy, scaling, or follicular plugging"],
    causes: ["Autoimmune connective tissue inflammation triggered or worsened by ultraviolet radiation"],
    treatmentOptions: ["Strict UV photoprotection and specialist dermatology/rheumatology workup for targeted immunomodulatory care."],
  },
  "nail-disease": {
    symptoms: ["Nail plate discoloration (yellow, white, or brown), thickening, or brittleness", "Subungual debris or nail bed separation"],
    causes: ["Fungal infection (onychomycosis), repetitive microtrauma, psoriasis, or nutritional factors"],
    treatmentOptions: ["Keep nails trimmed and dry; confirm with clinician microscopy/culture before long-course antifungal therapy."],
  },
  "contact-dermatitis": {
    symptoms: ["Intensely itchy, erythematous, sometimes vesicular or linear rash", "Clear demarcation matching contact exposure"],
    causes: ["Allergic or irritant skin reaction to plants (poison ivy), fragrances, metals (nickel), or harsh chemicals"],
    treatmentOptions: ["Identify and wash away the offending trigger, apply cool compresses and barrier creams, and seek prescription topical steroids if widespread."],
  },
  "psoriasis": {
    symptoms: ["Well-demarcated erythematous plaques", "Silvery-white or violaceous scaling", "Possible mild pruritus, fissuring, or joint stiffness"],
    causes: ["Immune-mediated accelerated epidermal turnover", "Genetic predisposition", "Stress, infection, or skin trauma triggers"],
    treatmentOptions: ["Daily keratolytics/emollients and dermatologist evaluation for topical corticosteroids, vitamin D analogues, phototherapy, or systemic care."],
  },
  "infestations-bites": {
    symptoms: ["Clustered erythematous papules, burrows, or central puncta", "Intense pruritus, often worse at night"],
    causes: ["Arthropod bites, mites (scabies), or localized hypersensitivity to insect saliva"],
    treatmentOptions: ["Avoid scratching to prevent secondary infection; consult a pharmacist or clinician for soothing antihistamines or targeted antiparasitic treatment."],
  },
  "seborrheic-keratoses": {
    symptoms: ["Waxy, stuck-on tan, brown, or dark plaques", "Slightly rough or verrucous surface"],
    causes: ["Common benign epidermal proliferation associated with skin aging and genetics"],
    treatmentOptions: ["Usually requires no treatment unless irritated; confirm with a dermatologist if it changes or mimics pigmented lesions."],
    isBenignOrNormal: true,
  },
  "systemic-disease": {
    symptoms: ["Cutaneous plaques, nodules, or rashes associated with broader metabolic or systemic signs"],
    causes: ["Internal endocrine, vascular, nutritional, or inflammatory conditions presenting with skin manifestations"],
    treatmentOptions: ["Schedule a comprehensive medical evaluation with a primary care physician or dermatologist."],
  },
  "tinea": {
    symptoms: ["Annular or scaly plaques with an active raised border", "Central clearing or localized itching"],
    causes: ["Superficial dermatophyte or yeast (Candida) fungal infection favored by warmth and moisture"],
    treatmentOptions: ["Keep the area clean and dry; targeted topical antifungals recommended by a pharmacist or clinician."],
  },
  "urticaria": {
    symptoms: ["Transient raised wheals (hives) with surrounding erythema", "Intense itching that migrates or resolves within 24 hours per lesion"],
    causes: ["Histamine release triggered by allergens, viral infections, physical pressure/cold, or stress"],
    treatmentOptions: ["Non-sedating oral antihistamines and trigger avoidance; seek emergency care if lip/tongue swelling or breathing difficulty occurs."],
  },
  "vascular-tumors": {
    symptoms: ["Bright red, violaceous, or bluish vascular papule or plaque", "May blanch partially under pressure or bleed easily if traumatized"],
    causes: ["Benign proliferation of cutaneous blood vessels (e.g., cherry angioma, hemangioma, pyogenic granuloma)"],
    treatmentOptions: ["Often benign and monitored conservatively; consult a dermatologist for dermatoscopy if rapidly growing or bleeding."],
    isBenignOrNormal: true,
  },
  "vasculitis": {
    symptoms: ["Non-blanching palpable purpura or petechiae", "Possible localized tenderness or lower-extremity clustering"],
    causes: ["Immune-complex inflammation of small blood vessel walls linked to infection, medication, or autoimmune factors"],
    treatmentOptions: ["Prompt physician evaluation to assess underlying triggers and systemic involvement."],
  },
  "warts": {
    symptoms: ["Well-circumscribed rough hyperkeratotic papules or smooth dome-shaped lesions", "Occasional pinpoint dark dots"],
    causes: ["Cutaneous viral infection (HPV or Molluscum contagiosum) entering through minor skin micro-abrasions"],
    treatmentOptions: ["Avoid picking to prevent spread; over-the-counter salicylic acid or clinician cryotherapy."],
  },
  "melanoma": {
    symptoms: ["Asymmetric pigmented lesion with irregular borders or multiple colors (brown, black, red, white)", "Evolving size, shape, or elevation (ABCDE criteria)"],
    causes: ["Malignant transformation of melanocytes driven by cumulative UV exposure and genetic susceptibility"],
    treatmentOptions: ["Seek prompt in-person evaluation and dermatoscopy by a board-certified dermatologist for urgent excision/biopsy assessment."],
  },
  "moles": {
    symptoms: ["Localized pigmented macule or papule", "Typically symmetric with uniform borders", "Stable coloration over time"],
    causes: ["Benign clustering of melanocytes", "Genetic traits and cumulative UV exposure"],
    treatmentOptions: ["Routine ABCDE self-monitoring; schedule dermatoscopic evaluation if asymmetry, border irregularity, color variation, or rapid growth appears."],
    isBenignOrNormal: true,
  },
  "actinic-keratosis": {
    symptoms: ["Rough, scaly, or gritty sun-exposed patches", "Pink, red, or tan flat-to-slightly-raised plaques"],
    causes: ["Long-term cumulative UV damage to keratinocytes on sun-exposed skin"],
    treatmentOptions: ["Dermatologist evaluation (cryotherapy, topical field therapy, and strict daily SPF 50+ sun protection)."],
  },
  "basal-cell-carcinoma": {
    symptoms: ["Pearly or translucent papule with rolled borders or visible telangiectasias", "Non-healing sore that crusts, oozes, or bleeds repeatedly"],
    causes: ["Chronic ultraviolet (UV) radiation damage to basal keratinocytes"],
    treatmentOptions: ["Schedule prompt dermatologist evaluation and dermatoscopy for biopsy confirmation and definitive localized removal."],
  },
  "benign-tumors": {
    symptoms: ["Firm, well-circumscribed dermal papule or slow-growing skin nodule", "Typically stable in size and uniform in color"],
    causes: ["Benign localized proliferation of fibrous, appendageal, or epidermal tissue (e.g., dermatofibroma)"],
    treatmentOptions: ["Usually benign requiring no active treatment; confirm with a dermatologist if painful, changing, or bleeding."],
    isBenignOrNormal: true,
  },
  "vitiligo": {
    symptoms: ["Well-demarcated depigmented (chalk-white) macules or patches", "Often symmetric or acral/periorificial distribution"],
    causes: ["Autoimmune loss of functional epidermal melanocytes", "Genetic predisposition and oxidative stress factors"],
    treatmentOptions: ["Daily broad-spectrum SPF 50+ sun protection and dermatologist evaluation for topical immunomodulators or phototherapy."],
  },
};

// Helper function to map confidence score to severity
function mapConfidenceToSeverity(confidence: number): 'Low' | 'Moderate' | 'High' {
  if (confidence >= 0.8) return 'High';
  if (confidence >= 0.5) return 'Moderate';
  return 'Low';
}

// Helper function to generate recommendations based on condition and severity
function generateDefaultRecommendations(condition: string, severity: 'Low' | 'Moderate' | 'High'): string[] {
  const baseRecommendations = [
    'Keep the affected area clean and dry.',
    'Avoid scratching or picking at the affected area.',
    'Use gentle, fragrance-free skincare products.',
  ];

  const severityRecommendations = {
    Low: [
      'Monitor the condition for any changes.',
      'Consider using over-the-counter treatments as directed.',
    ],
    Moderate: [
      'Schedule a follow-up with a healthcare provider.',
      'Document any changes in the condition.',
      'Consider prescription treatments if recommended.',
    ],
    High: [
      'Seek immediate medical attention if symptoms worsen.',
      'Follow prescribed treatment plan strictly.',
      'Keep detailed records of symptoms and treatment response.',
    ],
  };

  return [...baseRecommendations, ...severityRecommendations[severity]];
}

// Helper function to generate prevention tips
function generatePreventionTips(condition?: string): string[] {
  const tips = [
    'Maintain good skin hygiene.',
    'Use sunscreen with SPF 30 or higher daily.',
    'Stay hydrated and maintain a healthy diet.',
    'Avoid known triggers or irritants.',
    'Regular skin self-examinations.',
  ];
  return condition ? tips : tips;
}

// Helper function to determine when to see a doctor based on confidence
function getWhenToSeeDoctor(confidence: number): string {
  if (confidence >= 0.8) {
    return 'Seek medical attention immediately if symptoms worsen or persist.';
  }
  if (confidence >= 0.5) {
    return 'Schedule an appointment with a dermatologist for proper evaluation.';
  }
  return 'Monitor the condition and consult a healthcare provider if symptoms persist.';
}

// Helper function to calculate risk score based on confidence
function getRiskScoreFromConfidence(confidence: number): number {
  return Math.round(confidence * 100);
}

// Special type for non-skin image results
type NonSkinImageResult = {
  isNonSkinImage: true;
  message: string;
};

type SkinDetectionWarning = {
  isNonSkinImage: false;
  warning: string;
};

// Union type for all possible analysis results
export type AnalysisResult = SkinAnalysisResult | NonSkinImageResult | SkinDetectionWarning;

declare global {
  interface Window {
    tf: typeof import('@tensorflow/tfjs');
  }
}

// Initialize face detection model
async function loadFaceDetector() {
  if (faceDetector) {
    console.log('Face detector already loaded');
    return true;
  }
  if (modelLoadAttempted) {
    console.log('Face detector load already attempted, skipping');
    return false;
  }
  
  modelLoadAttempted = true;
  console.log('Attempting to load face detection model...');
  
  try {
    // Set TensorFlow.js backend (WebGL for GPU acceleration)
    await tf.setBackend('webgl');
    console.log('TensorFlow.js backend set to WebGL');
    
    // Load the face landmarks model
    const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh;
    const detectorConfig: faceLandmarksDetection.MediaPipeFaceMeshTfjsModelConfig = {
      runtime: 'tfjs',
      maxFaces: 1,
      refineLandmarks: false
    };
    
    console.log('Creating face detector with config:', detectorConfig);
    faceDetector = await faceLandmarksDetection.createDetector(
      model,
      detectorConfig
    );
    
    console.log('Face detection model loaded successfully');
    return true;
  } catch (err) {
    console.error('Failed to load face detection model:', err);
    return false;
  }
}

// Optional texture analysis helper for human skin detection
export function analyzeTexture(imageData: ImageData): number {
  const data = imageData.data;
  let textureScore = 0;
  let sampleCount = 0;
  let edgeCount = 0;
  
  // Sample pixels in a grid pattern
  for (let y = 0; y < imageData.height; y += 10) {
    for (let x = 0; x < imageData.width; x += 10) {
      const idx = (y * imageData.width + x) * 4;
      
      // Skip transparent pixels
      if (data[idx + 3] === 0) continue;
      
      // Calculate local variance and edge detection
      let localVariance = 0;
      let neighborCount = 0;
      let localEdges = 0;
      
      // Check 8 surrounding pixels
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          
          const nx = x + dx;
          const ny = y + dy;
          
          if (nx >= 0 && nx < imageData.width && ny >= 0 && ny < imageData.height) {
            const nidx = (ny * imageData.width + nx) * 4;
            
            // Skip transparent pixels
            if (data[nidx + 3] === 0) continue;
            
            // Calculate color difference
            const diff = Math.abs(data[idx] - data[nidx]) +
                        Math.abs(data[idx + 1] - data[nidx + 1]) +
                        Math.abs(data[idx + 2] - data[nidx + 2]);
            
            localVariance += diff;
            neighborCount++;

            // Edge detection
            if (diff > 50) { // Threshold for edge detection
              localEdges++;
            }
          }
        }
      }
      
      if (neighborCount > 0) {
        textureScore += localVariance / neighborCount;
        edgeCount += localEdges;
        sampleCount++;
      }
    }
  }
  
  // Calculate pattern consistency
  const edgeDensity = edgeCount / sampleCount;
  const textureVariance = textureScore / sampleCount / 255;
  
  // Human skin typically has:
  // 1. Moderate edge density (not too high like fur, not too low like smooth surfaces)
  // 2. Consistent texture variance
  // 3. No repeating patterns like fur or scales
  const isHumanSkinPattern = 
    edgeDensity > 0.1 && edgeDensity < 0.4 && // Edge density range for human skin
    textureVariance > 0.1 && textureVariance < 0.3; // Texture variance range for human skin
  
  return isHumanSkinPattern ? 1.0 : 0.0;
}

// Helper function to detect if an image contains animal-like features
async function containsAnimalFeatures(imageData: string): Promise<boolean> {
  console.log('Starting animal feature detection...');
  return new Promise((resolve) => {
    const img = new Image();
    
    img.onload = () => {
      console.log('Image loaded for animal detection, dimensions:', img.width, 'x', img.height);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        console.error('Failed to create canvas context for animal detection');
        return resolve(false);
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      
      try {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // Analyze color distribution for animal-like patterns
        let greenDominance = 0;
        let brownGrayDominance = 0;
        let totalPixels = 0;
        
        console.log('Analyzing pixel colors for animal features...');
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          
          // Skip transparent pixels
          if (data[i + 3] < 100) continue;
          
          totalPixels++;
          
          // Check for green dominance (common in nature/animal backgrounds)
          if (g > r * 1.2 && g > b * 1.2) greenDominance++;
          
          // Check for brown/gray tones (common in animal fur)
          const isBrownGray = (r > 50 && r < 200) && 
                           (Math.abs(r - g) < 30) && 
                           (Math.abs(g - b) < 30);
          if (isBrownGray) brownGrayDominance++;
        }
        
        // Calculate percentages
        const greenPercent = (greenDominance / totalPixels) * 100;
        const brownGrayPercent = (brownGrayDominance / totalPixels) * 100;
        
        console.log('Animal detection results:', {
          greenPercent: greenPercent.toFixed(1) + '%',
          brownGrayPercent: brownGrayPercent.toFixed(1) + '%',
          totalPixels
        });
        
        // If either green or brown/gray dominates, it might be an animal
        const isLikelyAnimal = greenPercent > 30 || brownGrayPercent > 60;
        console.log('Animal detection conclusion:', isLikelyAnimal ? 'Likely animal' : 'Not likely animal');
        return resolve(isLikelyAnimal);
        
      } catch (error) {
        console.error('Error in animal detection:', error);
        return resolve(false);
      }
    };
    
    img.onerror = (error) => {
      console.error('Error loading image for animal detection:', error);
      resolve(false);
    };
    img.src = imageData;
  });
}

// Enhanced skin detection function
async function isHumanSkinImage(imageData: string): Promise<boolean> {
  try {
    // Check if running in browser environment
    if (typeof window === 'undefined' || !window.document) {
      console.warn('Not in browser environment, using basic skin detection');
      return false;
    }
    
    // Load face detector if not already loaded
    const detectorReady = await loadFaceDetector();
    if (!detectorReady) {
      console.warn('Face detector not available, using basic skin detection');
      return await basicSkinDetection(imageData);
    }

    // Convert base64 to image element
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = imageData;
    });

    // Check image dimensions
    if (img.width < 100 || img.height < 100) {
      console.warn('Image too small for reliable analysis');
      return false;
    }

    // Create canvas for face detection
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0, img.width, img.height);

    // Face detector should already be loaded at this point
    if (!faceDetector) {
      console.warn('Face detector not available, falling back to basic detection');
      return await basicSkinDetection(imageData);
    }
    
    // Convert canvas to tensor
    const tensor = tf.browser.fromPixels(canvas);
    try {
      // Detect faces using TensorFlow.js
      const faces = await faceDetector.estimateFaces(tensor);
      
      // If faces are detected, perform additional verification
      if (faces.length > 0) {
        console.log(`${faces.length} face(s) detected, verifying...`);
        
        // Additional checks for human face verification
        const face = faces[0];
        let isHumanLike = false;
        
        // Check 1: Face landmarks (if available)
        if (face.keypoints) {
          // Robust feature presence checks
          const keyNames = face.keypoints.map((kp: faceLandmarksDetection.Keypoint) => kp.name?.toLowerCase() || '');
          const eyeCount = keyNames.filter((n: string) => n.includes('eye')).length;
          const hasEyes = eyeCount >= 2;            // both eyes ideally
          const hasNose = keyNames.some((n: string) => n.includes('nose'));
          const hasMouth = keyNames.some((n: string) => n.includes('mouth') || n.includes('lip'));

          // Consider human-like if at least two of the three primary features are present,
          // or both eyes are detected (common for most photo angles)
          const featureScore = (hasEyes ? 1 : 0) + (hasNose ? 1 : 0) + (hasMouth ? 1 : 0);
          isHumanLike = featureScore >= 2 || hasEyes;
          console.log(`Face features - Eyes: ${hasEyes}, Nose: ${hasNose}, Mouth: ${hasMouth}, Score: ${featureScore}`);

          if (!isHumanLike) {
            console.log('Facial landmark verification uncertain, but proceeding with additional skin checks.');
          }
        }
        
        // Check 2: Face proportions (if bounding box is available)
        if (face.box) {
          const { width, height } = face.box;
          const aspectRatio = width / height;
          
          // Human faces typically have aspect ratio between 0.6 and 0.8
          isHumanLike = aspectRatio > 0.5 && aspectRatio < 0.9; // Slightly more lenient ratio
          console.log(`Face aspect ratio: ${aspectRatio.toFixed(2)}`);
          
          if (!isHumanLike) {
            console.log('Face bounding box:', face.box);
            console.log('Face proportions not human-like, falling back to basic detection');
            return await basicSkinDetection(imageData);
          }
        }
        
        // Final verification: Run through basic skin detection as an additional check
        console.log('Running additional skin verification...');
        const basicSkinCheck = await basicSkinDetection(imageData);
        
        if (!basicSkinCheck) {
          console.log('Basic skin detection failed, rejecting image.');
          return false;
        }
        
        console.log('Human face and skin verified');
        return true;
      }
      
      // Fall back to basic color detection if no face is detected
      console.log('No face detected, running animal check before color analysis');
      const animalCheck = await containsAnimalFeatures(imageData);
      if (animalCheck) {
        console.log('Animal features detected, rejecting image');
        return false;
      }
      return await basicSkinDetection(imageData);
      
    } catch (error) {
      console.error('Error during face detection:', error);
      return await basicSkinDetection(imageData);
    } finally {
      // Clean up tensor in all cases
      tensor.dispose();
    }
  } catch (error) {
    console.error('Unexpected error in isHumanSkinImage:', error);
    return false; // Default to false on error
  }
}

// Enhanced basic skin detection with improved human/animal differentiation
async function basicSkinDetection(imageData: string): Promise<boolean> {
  return new Promise((resolve) => {
    // Check if running in browser environment
    if (typeof document === 'undefined') {
      console.warn('Not in browser environment, cannot perform skin detection');
      return resolve(false);
    }

    const img = new Image();
    
    img.onerror = () => {
      console.error('Error loading image for skin detection');
      return resolve(false);
    };
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        console.warn('Could not create canvas context');
        return resolve(false);
      }

      canvas.width = img.width;
      canvas.height = img.height;
      
      try {
        // Draw image on canvas
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        // Get image data
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // Calculate brightness and color statistics
        let minLum = 255, maxLum = 0;
        let totalR = 0, totalG = 0;
        let validPixels = 0;
        const lums = [];
        
        // First pass: Calculate luminance and basic stats
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          
          if (a < 128) continue;
          
          const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          lums.push(lum);
          minLum = Math.min(minLum, lum);
          maxLum = Math.max(maxLum, lum);
          
          totalR += r;
          totalG += g;
          validPixels++;
        }
        
        const avgR = totalR / (validPixels || 1);
        const avgG = totalG / (validPixels || 1);
        const avgLum = lums.reduce((a, b) => a + b, 0) / (validPixels || 1);
        
        // Edge Detection Pass (for fur/feather detection)
        let edgePixels = 0;
        const edgeThreshold = 30;
        
        // Simple Sobel edge detection
        const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
        const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
        
        const sampleStep = 4;
        const width = canvas.width;
        const height = canvas.height;
        
        for (let y = 1; y < height - 1; y += sampleStep) {
          for (let x = 1; x < width - 1; x += sampleStep) {
            let gx = 0, gy = 0;
            for (let ky = -1, ki = 0; ky <= 1; ky++) {
              for (let kx = -1; kx <= 1; kx++, ki++) {
                const kidx = ((y + ky) * width + (x + kx)) * 4;
                const lum = 0.299 * data[kidx] + 0.587 * data[kidx + 1] + 0.114 * data[kidx + 2];
                gx += lum * sobelX[ki];
                gy += lum * sobelY[ki];
              }
            }
            
            const gradient = Math.sqrt(gx * gx + gy * gy);
            if (gradient > edgeThreshold) {
              edgePixels++;
            }
          }
        }
        
        const edgeDensity = edgePixels / ((width * height) / (sampleStep * sampleStep));
        console.log(`Edge density: ${(edgeDensity * 100).toFixed(1)}%`);
        
        // Preliminary skin color check
        let preliminarySkinPixels = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const y = 0.299 * r + 0.587 * g + 0.114 * b;
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

          if (y > 80 && cb > 85 && cb < 135 && cr > 135 && cr < 180) {
            preliminarySkinPixels++;
          }
        }
        const preliminarySkinPercentage = (preliminarySkinPixels / (data.length / 4)) * 100;
        console.log(`Preliminary skin color percentage: ${preliminarySkinPercentage.toFixed(1)}%`);

        // Adaptive edge threshold based on skin color presence
        const adaptiveEdgeThreshold = preliminarySkinPercentage > 5 ? 0.50 : 0.25;
        console.log(`Adaptive edge threshold: ${(adaptiveEdgeThreshold * 100).toFixed(1)}%`);

        // Early acceptance for high skin color percentage
        if (preliminarySkinPercentage > 50 && edgeDensity <= adaptiveEdgeThreshold) {
          console.log('High skin color percentage and acceptable edge density; accepting despite texture.');
          return resolve(true);
        }

        // Reject if edge density is too high (likely fur/feathers)
        if (edgeDensity > adaptiveEdgeThreshold) {
          console.log(`High edge density detected (${(edgeDensity * 100).toFixed(1)}% > ${(adaptiveEdgeThreshold * 100).toFixed(1)}%), likely animal fur/feathers`);
          return resolve(false);
        }
        
        // Calculate dynamic thresholds
        const lumRange = maxLum - minLum;
        const lumThreshold = minLum + (lumRange * 0.2);
        const highlightThreshold = minLum + (lumRange * 0.8);
        const brightnessFactor = Math.min(1.5, Math.max(0.7, avgLum / 128));
        
        // Initialize detection variables
        let skinPixels = 0;
        let textureVariance = 0;
        let previousLum = lums[0] || 0;
        const totalPixels = canvas.width * canvas.height;
        
        // Second pass: Enhanced skin detection
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          
          if (a < 128) continue;
          
          const lum = lums[i >> 2];
          
          if (lum < lumThreshold || lum > highlightThreshold) continue;
          
          // Convert to YCbCr color space
          const y = 0.299 * r + 0.587 * g + 0.114 * b;
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          
          // Dynamic color bounds based on brightness
          const cbMin = 80 + (1 - brightnessFactor) * 10;
          const cbMax = 140 + (1 - brightnessFactor) * 10;
          const crMin = 125 - (1 - brightnessFactor) * 10;
          const crMax = 180 + (1 - brightnessFactor) * 10;
          
          // Enhanced skin detection with strict color ratios
          const isSkin = (y > 80 && y < 240) &&
                        (cb > cbMin && cb < cbMax) &&
                        (cr > crMin && cr < crMax) &&
                        (r > 70 && g > 45 && b > 25) &&
                        (r > g && r > b) &&
                        (Math.abs(r - g) > 15) &&
                        (r / (g + 1) > 1.05) &&
                        (r / (g + 1) < 2.5) &&
                        (r / (b + 1) > 1.1) &&
                        (r / (b + 1) < 3.0);
          
          if (isSkin) {
            skinPixels++;
            
            // Texture analysis
            const lumChange = Math.abs(lum - previousLum);
            if (lumChange > 15) {
              textureVariance++;
            }
          }
          
          previousLum = lum;
        }
        
        // Early acceptance for high preliminary skin percentage
        if (preliminarySkinPercentage > 50 && edgeDensity < adaptiveEdgeThreshold) {
          console.log('High preliminary skin percentage with acceptable texture — accepting image as human skin.');
          return resolve(true);
        }
        
        // Calculate final metrics
        const skinPercentage = (skinPixels / totalPixels) * 100;
        const textureScore = (textureVariance / skinPixels) * 100 || 0;
        
        console.log(`Skin detection: ${skinPercentage.toFixed(1)}% skin-like pixels`);
        console.log(`Texture variance: ${textureScore.toFixed(1)}%`);
        
        // Adaptive thresholds based on image characteristics
        const isCloseUp = totalPixels < 300000;
        let minSkinThreshold = isCloseUp ? 3 : 15;
        const maxTextureScore = isCloseUp ? 25 : 40;
        
        // Adjust for green-tinted images
        if (avgG > avgR * 1.1) {
          minSkinThreshold += 5;
        }
        
        // Final decision
        const isSkin = skinPercentage > minSkinThreshold && 
                      textureScore < maxTextureScore;
                      
        console.log(`Skin detection result: ${isSkin ? 'Human skin detected' : 'No human skin detected'}`);
        
        resolve(isSkin);
      } catch (error) {
        console.error('Error in skin detection:', error);
        resolve(false);
      }
    };
    
    img.src = imageData;
  });
}

// Main function to analyze skin images
export async function analyzeSkinImage(imageData: string): Promise<AnalysisResult> {
  console.log('Starting skin image analysis...');
  
  let warningMessage: string | undefined;

  try {
    console.log('Performing initial skin verification...');
    
    // First, perform a comprehensive check for human skin
    const isHumanSkin = await isHumanSkinImage(imageData);
    console.log('Initial skin verification result:', isHumanSkin);
    
    if (!isHumanSkin) {
      console.warn('Image failed skin verification');
      return {
        isNonSkinImage: true,
        message: 'This image does not contain human skin and cannot be analyzed.'
      } as NonSkinImageResult;
    }

    // If it is human skin, then do a basic skin check without being too strict
    console.log('Running basic skin detection for warning purposes...');
    const basicSkinCheck = await basicSkinDetection(imageData);
    console.log('Basic skin check result:', basicSkinCheck);
    
    if (!basicSkinCheck) {
      console.warn('Basic skin check failed, but proceeding with analysis for warning');
      warningMessage = 'The image quality may be poor or the skin may not be clearly visible. Analysis results may be less accurate.';
    }
    
    console.log('Proceeding with API analysis via backend proxy...');
    
    // Convert base64 to blob
    const parts = imageData.split(';');
    const mimeType = parts[0].split(':')[1];
    const base64 = parts[1].split(',')[1];
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: mimeType });

    // Create form data for internal proxy route
    const formData = new FormData();
    formData.append('file', blob, 'image.jpg');
    formData.append('model', MODEL);
    formData.append('language', LANGUAGE);
    formData.append('simple_names', 'true');
    formData.append('anon_filter', 'false');

    console.log('Making API request to /api/analyze...');
    // Make API request through secure server route (no API key in browser)
    const response = await fetch(API_URL, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      
      // If image is not of skin (Autoderm v1 400 or v2 422), surface non-skin popup
      if (
        (response.status === 400 || response.status === 422) &&
        /not of skin|does not contain skin|no skin/i.test(errorText)
      ) {
        console.warn('API reported non-skin image:', errorText);
        return {
          isNonSkinImage: true,
          message: 'This image does not contain human skin and cannot be analyzed.'
        };
      }

      console.error('API Error Response:', errorText);
      
      // If API limit is reached, fall back to mock data
      if (response.status === 429 || (errorText && errorText.includes('API_LIMIT_REACHED'))) {
        console.warn('API limit reached, using mock data');
        const mockResult = mockAnalysisResults[Math.floor(Math.random() * mockAnalysisResults.length)];
        return {
          ...mockResult,
          id: generateUUID(),
          message: 'API limit reached. Showing sample analysis.'
        };
      }
      
      // For other API errors, return generic error
      console.warn('API error, using mock data');
      const mockResult = mockAnalysisResults[Math.floor(Math.random() * mockAnalysisResults.length)];
      return {
        ...mockResult,
        id: generateUUID(),
        message: 'Using sample analysis due to API error.'
      };
    }

    const data = await response.json();
    console.log('API Response:', data);

    // If server indicates demo mode (no API key on server), use sample data
    if (data.demoMode) {
      console.warn('Server running in Demo Mode, using sample analysis');
      const mockResult = mockAnalysisResults[Math.floor(Math.random() * mockAnalysisResults.length)];
      return {
        ...mockResult,
        id: generateUUID(),
        warning: 'DEMO MODE: No API key configured on server. Showing sample analysis for demonstration purposes.',
      };
    }

    if (!data.success) {
      // Handle non-skin image case
      if (data.message && (data.message.includes('not of skin') || data.message.includes('no skin'))) {
        console.warn('API reported non-skin image:', data.message);
        return {
          isNonSkinImage: true,
          message: 'This image does not contain human skin and cannot be analyzed.'
        };
      }
      
      // Handle other unsuccessful responses
      console.warn('API returned unsuccessful response:', data.message);
      return {
        isNonSkinImage: true,
        message: 'Unable to analyze the image. Please try again with a clearer photo.'
      };
    }

    // Ensure predictions array is present and non-empty
    if (!data.predictions || !Array.isArray(data.predictions) || data.predictions.length === 0) {
      console.warn('API returned success but no predictions found');
      return {
        isNonSkinImage: true,
        message: 'No clear skin condition could be detected from this image. Please try again with a clearer photo.'
      };
    }

    // Get the top prediction
    const topPrediction = data.predictions[0];
    console.log('Top prediction:', topPrediction);

    const guidance = CONDITION_GUIDANCE_MAP[topPrediction.classificationId];
    const isNormalSkin = topPrediction.classificationId === 'unknown-normal';
    const severity: 'Low' | 'Moderate' | 'High' = isNormalSkin
      ? 'Low'
      : guidance?.isBenignOrNormal && topPrediction.confidence < 0.85
        ? 'Low'
        : mapConfidenceToSeverity(topPrediction.confidence);
    const riskScore = isNormalSkin
      ? Math.max(5, Math.round((1 - topPrediction.confidence) * 40))
      : getRiskScoreFromConfidence(topPrediction.confidence);

    const secondarySummary = data.predictions
      .slice(1, 3)
      .map((p: AutoDermPrediction) => `${p.name} (${(p.confidence * 100).toFixed(1)}%)`)
      .join(', ');

    // Map the API response to our SkinAnalysisResult format
    const result: SkinAnalysisResult = {
      id: data.id,
      condition: topPrediction.name,
      description: isNormalSkin
        ? `No clear dermatological lesion flagged (${(topPrediction.confidence * 100).toFixed(1)}% confidence)`
        : `Detected with ${(topPrediction.confidence * 100).toFixed(1)}% confidence`,
      severity,
      riskScore,
      confidence: topPrediction.confidence,
      differentials: data.predictions.slice(0, 3).map((p: AutoDermPrediction) => ({
        name: p.name,
        confidence: p.confidence,
        icd: p.icd,
        readMoreUrl: p.readMoreUrl,
        classificationId: p.classificationId,
      })),
      modelUsed: typeof data.model === 'string' ? data.model : undefined,
      recommendations: isNormalSkin
        ? [
            'Continue gentle daily cleansing and moisturizing.',
            'Apply broad-spectrum SPF 30+ sunscreen daily.',
            'Monitor any spot that changes in size, shape, or color.',
          ]
        : generateDefaultRecommendations(topPrediction.name, severity),
      conditionDetails: {
        symptoms: guidance?.symptoms ?? [
          "Noticeable visual changes in skin area",
          "Irregularity in skin texture or coloration",
        ],
        causes: guidance?.causes ?? [
          "Genetic, environmental, or immunological factors",
        ],
        whenToSeeDoctor: isNormalSkin
          ? 'No urgent indicators detected in this image. Consult a dermatologist if you notice new, changing, painful, or persistent skin symptoms.'
          : getWhenToSeeDoctor(topPrediction.confidence),
        treatmentOptions: guidance?.treatmentOptions ?? [
          "Consult a qualified dermatologist for a comprehensive in-person examination and personalized care plan.",
        ],
      },
      preventionTips: generatePreventionTips(topPrediction.name),
      additionalNotes: `ICD Code: ${topPrediction.icd}.${secondarySummary ? ` Differential probabilities: ${secondarySummary}.` : ''} Reference: ${topPrediction.readMoreUrl}`,
      warning: warningMessage,
    };

    console.log('Analysis complete:', result);
    return result;
  } catch (error) {
    console.error('Error analyzing skin image:', error);
    return {
      isNonSkinImage: true,
      message: 'An error occurred while analyzing the image. Please try again.'
    };
  }
}