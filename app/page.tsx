"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  Cpu,
  FileText,
  History,
  Info,
  Layers,
  Quote,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { InteractiveLogo } from "@/components/interactive-logo"
import { useToast } from "@/hooks/use-toast"
import {
  ABCDE_GUIDE,
  CONDITION_CATALOG,
  CONDITION_CATEGORIES,
  ENSEMBLE_MODELS,
  LANDING_FAQS,
  type ConditionCategory,
} from "@/components/landing-data"

const BACKGROUND_PATTERN = `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 18c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm48 25c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm-43-7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm63 31c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM34 90c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm56-76c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM12 86c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm28-65c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm23-11c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-6 60c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm29 22c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM32 63c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm57-13c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-9-21c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM60 91c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM35 41c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM12 60c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2z' fill='%230f766e' fillOpacity='1' fillRule='evenodd'/%3E%3C/svg%3E")`

interface DemoSample {
  id: string
  tabLabel: string
  severity: "Low" | "Moderate"
  summary: string
  latency: string
  differentials: Array<{
    name: string
    code: string
    pct: number
  }>
}

const DEMO_SAMPLES: readonly DemoSample[] = [
  {
    id: "psoriasis",
    tabLabel: "Psoriasis",
    severity: "Moderate",
    summary: "Well-demarcated erythematous plaques with scaling",
    latency: "1.02s",
    differentials: [
      { name: "1. Psoriasis / Lichen Planus", code: "L40.0", pct: 66.3 },
      { name: "2. Fungal Skin Infection", code: "B35.9", pct: 8.8 },
      { name: "3. Systemic Skin Sign", code: "R21", pct: 6.5 },
    ],
  },
  {
    id: "eczema",
    tabLabel: "Eczema",
    severity: "Low",
    summary: "Dry erythematous patches consistent with barrier flare",
    latency: "0.94s",
    differentials: [
      { name: "1. Atopic Dermatitis", code: "L20.9", pct: 76.4 },
      { name: "2. Contact Dermatitis", code: "L25.9", pct: 9.2 },
      { name: "3. Fungal Skin Infection", code: "B35.9", pct: 4.1 },
    ],
  },
  {
    id: "acne",
    tabLabel: "Acne",
    severity: "Moderate",
    summary: "Inflamed follicular papules & comedones detected",
    latency: "1.08s",
    differentials: [
      { name: "1. Acne / Rosacea", code: "L70.0", pct: 60.1 },
      { name: "2. Bacterial Skin Infection", code: "L03.90", pct: 16.8 },
      { name: "3. Arthropod Bite / Lesion", code: "B88.9", pct: 13.3 },
    ],
  },
  {
    id: "nevus",
    tabLabel: "Mole",
    severity: "Low",
    summary: "Pigmented lesion screened — ABCDE tracking recommended",
    latency: "1.12s",
    differentials: [
      { name: "1. Melanocytic Nevus (Mole)", code: "D22.9", pct: 68.5 },
      { name: "2. Seborrheic Keratosis", code: "L82.1", pct: 18.4 },
      { name: "3. Actinic Keratosis", code: "L57.0", pct: 5.9 },
    ],
  },
]

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Capture or Upload",
    description:
      "Snap a camera photo or pick a close-up image. On-device checks verify skin focus and lighting first.",
    icon: Camera,
  },
  {
    step: "02",
    title: "3-Model Consensus",
    description:
      "ConvNeXt, DINOv2, and ViT ONNX models run multi-crop inference locally without API keys or limits.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "Differentials & PDF",
    description:
      "Inspect Top-3 possibilities, clinical guidance, and ICD-10 context, then export a clean A4 PDF report.",
    icon: FileText,
  },
] as const

const CAPABILITIES = [
  {
    title: "28 Canonical Conditions",
    description:
      "Covers inflammatory rashes (psoriasis, eczema), infections (tinea, warts), acne/rosacea, and pigmented lesions.",
    icon: ShieldCheck,
    href: "/upload",
    cta: "Upload a photo",
    badge: "ICD-10",
  },
  {
    title: "UV Index & Air Quality",
    description:
      "Check real-time UV exposure windows and local AQI telemetry before stepping outside.",
    icon: Sun,
    href: "/uv",
    cta: "Open UV tracker",
    badge: "Live Data",
  },
  {
    title: "Private On-Device History",
    description:
      "Store scan reports inside browser IndexedDB so past results stay handy without cloud accounts.",
    icon: History,
    href: "/history",
    cta: "Browse history",
    badge: "IndexedDB",
  },
  {
    title: "Accessible by Design",
    description:
      "Adjust text scale, high-contrast colors, audio guidance, or reduced motion across every view.",
    icon: Sparkles,
    href: "/accessibility",
    cta: "Accessibility settings",
    badge: "WCAG",
  },
] as const

const TRUST_HIGHLIGHTS = [
  "28 Clinical Categories",
  "Zero API Limits",
  "Print-Ready A4 PDFs",
  "Private Scan Log",
] as const

export default function LandingPage() {
  const router = useRouter()
  const { toast } = useToast()
  const dropInputRef = useRef<HTMLInputElement>(null)
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [, setLogoClicks] = useState(0)
  const [selectedSampleId, setSelectedSampleId] = useState<string>("psoriasis")
  const [isSimulatingPass, setIsSimulatingPass] = useState(false)
  const [isDraggingOverHero, setIsDraggingOverHero] = useState(false)
  const [activeCategory, setActiveCategory] = useState<ConditionCategory>("all")
  const [activeAbcdeLetter, setActiveAbcdeLetter] = useState<string>("A")

  const activeSample =
    DEMO_SAMPLES.find((item) => item.id === selectedSampleId) ?? DEMO_SAMPLES[0]

  const filteredConditions =
    activeCategory === "all"
      ? CONDITION_CATALOG.slice(0, 9)
      : CONDITION_CATALOG.filter((item) => item.category === activeCategory)

  const activeAbcde =
    ABCDE_GUIDE.find((item) => item.letter === activeAbcdeLetter) ?? ABCDE_GUIDE[0]

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current)
    }
  }, [])

  const triggerSampleSwitch = (id: string) => {
    setSelectedSampleId(id)
    setIsSimulatingPass(true)
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current)
    scanTimerRef.current = setTimeout(() => {
      setIsSimulatingPass(false)
    }, 360)
  }

  const handleQuickImageHandoff = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Please choose an image file",
        description: "JPEG, PNG, or WebP photos work best.",
        variant: "destructive",
      })
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      const dataUrl = event.target?.result
      if (typeof dataUrl === "string") {
        sessionStorage.setItem("derm-ai-pending-upload", dataUrl)
        router.push("/upload")
      }
    }
    reader.readAsDataURL(file)
  }

  const handleLogoInteraction = () => {
    setLogoClicks((prev) => {
      const newCount = prev + 1

      if (newCount === 5) {
        toast({
          title: "You found an easter egg!",
          description: "You really like our logo, don't you?",
        })
      }

      if (newCount === 10) {
        toast({
          title: "Wow, you're persistent!",
          description: "The magnifying glass is getting tired...",
        })
      }

      return newCount
    })
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-teal-50 via-white to-teal-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 relative overflow-x-clip">
      {/* Preserved Signature SVG Pattern */}
      <div
        className="absolute inset-0 z-0 opacity-10 dark:opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage: BACKGROUND_PATTERN,
          backgroundSize: "300px 300px",
        }}
      />

      {/* Frosted Top Navigation */}
      <header className="sticky top-0 z-30 w-full border-b border-[color:hsl(var(--border))] dark:border-slate-800/80 backdrop-blur-md bg-white/80 dark:bg-slate-950/75">
        <div className="container max-w-5xl mx-auto px-4 sm:px-6 min-h-[4rem] py-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <InteractiveLogo size="sm" onClick={handleLogoInteraction} />
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-bold text-base sm:text-lg text-slate-800 dark:text-white tracking-tight">
                Derm AI
              </span>
              <span className="font-mono-tech hidden sm:inline-flex items-center text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/25">
                Local AI
              </span>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-2">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden md:inline-flex text-sm text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-300"
            >
              <a href="#conditions" className="text-sm">Conditions</a>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden sm:inline-flex text-sm text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-300"
            >
              <Link href="/uv" className="text-sm">UV Index</Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden sm:inline-flex text-sm text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-300"
            >
              <a href="#faq" className="text-sm">FAQ</a>
            </Button>
            <Button
              asChild
              size="sm"
              className="bg-teal-500 hover:bg-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium px-3.5 shadow-sm transition-colors"
            >
              <Link href="/home" className="text-sm flex items-center gap-1.5">
                <span className="text-sm">Open App</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <div className="relative z-10 flex-1 container max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-20">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          <div className="lg:col-span-6 space-y-6 derm-reveal">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100/90 dark:bg-teal-950/70 border border-teal-500/30 text-teal-800 dark:text-teal-300">
              <Cpu className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono-tech text-[11px] font-medium tracking-wide">
                ONNX 3-MODEL CONSENSUS · ZERO API KEYS
              </span>
            </div>

            <h1 className="derm-balance font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12] text-[clamp(2rem,1.45rem+2.2vw,3rem)]">
              Clinical skin screening,{" "}
              <span className="font-editorial italic font-normal text-teal-600 dark:text-teal-400 [font-size:1.12em]">
                running privately
              </span>{" "}
              without limits.
            </h1>

            <p className="derm-pretty text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-[1.6]">
              Screen skin spots locally with ConvNeXt, DINOv2, and ViT consensus, compare Top-3 differentials, track UV &amp; air quality, and export print-ready A4 PDF reports.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="bg-teal-500 hover:bg-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium px-6 min-h-[2.75rem] shadow-md shadow-teal-900/20"
              >
                <Link href="/upload" className="text-sm flex items-center justify-center gap-2">
                  <Upload className="h-4 w-4" />
                  <span className="text-sm">Analyze a Skin Photo</span>
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-[color:hsl(var(--border))] dark:border-teal-800/80 dark:bg-slate-900/70 dark:hover:bg-slate-800/90 text-sm font-medium min-h-[2.75rem] px-5"
              >
                <Link href="/home" className="text-sm flex items-center justify-center gap-2">
                  <Camera className="h-4 w-4 text-teal-500 dark:text-teal-400" />
                  <span className="text-sm">Open Dashboard</span>
                </Link>
              </Button>
            </div>

            <ul className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-5 gap-y-2 pt-2">
              {TRUST_HIGHLIGHTS.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-500 dark:text-teal-400 shrink-0" />
                  <span className="text-xs">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Interactive Diagnostic Sandbox Card */}
          <div className="lg:col-span-6 derm-hero-glow derm-reveal">
            <article className="derm-preview-surface rounded-2xl border border-teal-500/25 dark:border-teal-700/40 p-5 sm:p-6 space-y-4">
              <header className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <InteractiveLogo size="sm" onClick={handleLogoInteraction} />
                    <div className="min-w-0">
                      <p className="font-mono-tech text-[11px] uppercase tracking-wider text-teal-700 dark:text-teal-400">
                        Clinical Preview
                      </p>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                        Consensus Screening
                      </h2>
                    </div>
                  </div>
                  <span className="font-mono-tech text-[11px] font-medium px-2.5 py-1 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 whitespace-nowrap shrink-0">
                    {isSimulatingPass ? "Scanning..." : `${activeSample.latency} local`}
                  </span>
                </div>

                {/* Preset Switcher Tabs */}
                <div
                  role="tablist"
                  aria-label="Sample skin condition presets"
                  className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950/70 border border-[color:hsl(var(--border))] dark:border-slate-800"
                >
                  {DEMO_SAMPLES.map((sample) => {
                    const selected = sample.id === activeSample.id
                    return (
                      <button
                        key={sample.id}
                        role="tab"
                        type="button"
                        aria-selected={selected}
                        onClick={() => triggerSampleSwitch(sample.id)}
                        className={
                          selected
                            ? "text-xs font-semibold py-1.5 px-2 rounded-lg bg-teal-500 text-white shadow-sm transition-colors"
                            : "text-xs font-medium py-1.5 px-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-300 hover:bg-white/60 dark:hover:bg-slate-800/70 transition-colors"
                        }
                      >
                        {sample.tabLabel}
                      </button>
                    )
                  })}
                </div>
              </header>

              {/* Differential Consensus Box */}
              <div className="rounded-xl bg-slate-100/90 dark:bg-slate-950/60 p-4 border border-[color:hsl(var(--border))] dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Differential Breakdown
                  </span>
                  <span
                    className={
                      activeSample.severity === "Moderate"
                        ? "font-mono-tech text-[11px] font-medium text-amber-600 dark:text-amber-300"
                        : "font-mono-tech text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                    }
                  >
                    {activeSample.severity} Severity
                  </span>
                </div>

                <div className="space-y-2.5">
                  {activeSample.differentials.map((item, idx) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={
                            idx === 0
                              ? "text-xs font-semibold text-teal-700 dark:text-teal-300 truncate"
                              : "text-xs text-slate-600 dark:text-slate-300 truncate"
                          }
                        >
                          {item.name}{" "}
                          <span className="font-mono-tech text-[11px] text-slate-400 font-normal">
                            ({item.code})
                          </span>
                        </span>
                        <span className="font-mono-tech text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                          {item.pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={
                            idx === 0
                              ? "h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-[width] duration-500 ease-out"
                              : "h-full bg-slate-400/70 dark:bg-slate-600 rounded-full transition-[width] duration-500 ease-out"
                          }
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/80 dark:border-slate-800/80">
                  {activeSample.summary}
                </p>
              </div>

              {/* Interactive Quick-Drop to Screen Immediately */}
              <input
                ref={dropInputRef}
                type="file"
                accept="image/*"
                aria-label="Drop or select a skin photo to screen immediately"
                className="hidden"
                onChange={(e) => handleQuickImageHandoff(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => dropInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDraggingOverHero(true)
                }}
                onDragLeave={() => setIsDraggingOverHero(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDraggingOverHero(false)
                  handleQuickImageHandoff(e.dataTransfer.files?.[0])
                }}
                className={
                  isDraggingOverHero
                    ? "w-full rounded-xl border-2 border-dashed border-teal-400 bg-teal-500/15 p-3.5 text-center transition-colors"
                    : "w-full rounded-xl border border-dashed border-teal-500/35 dark:border-teal-700/60 hover:border-teal-400 bg-teal-50/70 dark:bg-slate-800/50 hover:bg-teal-50 dark:hover:bg-slate-800/80 p-3.5 text-center transition-colors group"
                }
              >
                <div className="flex items-center justify-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-300">
                  <Upload className="h-4 w-4 transition-transform group-hover:-translate-y-0.5" />
                  <span className="text-xs font-semibold">
                    Drop a skin photo here — or click to screen yours now
                  </span>
                </div>
              </button>

              {/* Editorial Quote Footer */}
              <div className="flex items-start gap-2.5 rounded-xl bg-teal-50/60 dark:bg-slate-800/50 p-3 border border-teal-500/15 dark:border-slate-700/50">
                <Quote className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                <p className="font-editorial italic text-sm text-slate-700 dark:text-slate-200 leading-snug">
                  &ldquo;Healthy skin requires commitment, not a miracle. Take the first step today.&rdquo;
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* How Derm AI Works */}
        <section id="pipeline" aria-labelledby="workflow-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 border-b border-[color:hsl(var(--border))] dark:border-slate-800 pb-3">
            <div>
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Pipeline
              </p>
              <h2 id="workflow-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                How Derm AI Works
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Three transparent stages from photo to clinical summary
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {WORKFLOW_STEPS.map(({ step, title, description, icon: Icon }) => (
              <article
                key={step}
                className="derm-landing-card rounded-xl border border-[color:hsl(var(--border))] dark:border-teal-900/70 bg-white/90 dark:bg-slate-900/80 p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-10 w-10 rounded-lg bg-teal-500/10 dark:bg-teal-500/15 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono-tech text-[11px] font-semibold tracking-wider text-teal-700 dark:text-teal-300 px-2 py-0.5 rounded bg-teal-500/10">
                    STEP {step}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="derm-pretty text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 3-Model Ensemble Architecture */}
        <section id="architecture" aria-labelledby="architecture-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 border-b border-[color:hsl(var(--border))] dark:border-slate-800 pb-3">
            <div>
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Architecture
              </p>
              <h2 id="architecture-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Why 3 Local Models Beat One
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Each image runs 3-view TTA across three specialized ONNX networks
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ENSEMBLE_MODELS.map((model) => (
              <article
                key={model.name}
                className="derm-landing-card rounded-xl border border-[color:hsl(var(--border))] dark:border-teal-900/70 bg-white/90 dark:bg-slate-900/80 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-medium px-2 py-0.5 rounded bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/20">
                      {model.weightLabel}
                    </span>
                    <Layers className="h-4 w-4 text-teal-500 dark:text-teal-400 shrink-0" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {model.name}
                    </h3>
                    <p className="font-mono-tech text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {model.source}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
                    {model.specialty}
                  </p>
                </div>

                <ul className="space-y-1.5 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                  {model.highlights.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-500 shrink-0" />
                      <span className="text-xs">{bullet}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Condition Explorer */}
        <section id="conditions" aria-labelledby="conditions-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[color:hsl(var(--border))] dark:border-slate-800 pb-3">
            <div>
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Clinical Taxonomy
              </p>
              <h2 id="conditions-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Conditions We Screen
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter condition categories">
              {CONDITION_CATEGORIES.map((cat) => {
                const active = cat.id === activeCategory
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveCategory(cat.id)}
                    className={
                      active
                        ? "text-xs font-semibold px-3 py-1.5 rounded-full bg-teal-500 text-white shadow-sm transition-colors"
                        : "text-xs font-medium px-3 py-1.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border border-[color:hsl(var(--border))] dark:border-slate-700 hover:border-teal-500/50 transition-colors"
                    }
                  >
                    {cat.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredConditions.map((item) => (
              <article
                key={item.name}
                className="rounded-xl border border-[color:hsl(var(--border))] dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 p-4 flex flex-col justify-between gap-2.5 hover:border-teal-500/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    {item.name}
                  </h3>
                  <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-300 border border-slate-200 dark:border-slate-700 shrink-0">
                    {item.icd}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.clue}
                </p>
              </article>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <span>
              Showing {filteredConditions.length} highlighted conditions across our 28-class clinical map
            </span>
            <Link
              href="/upload"
              className="inline-flex items-center gap-1 font-semibold text-teal-600 dark:text-teal-400 hover:underline text-xs"
            >
              <span className="text-xs">Screen a photo against all 28 categories</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* Core Capabilities */}
        <section id="tools" aria-labelledby="tools-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 border-b border-[color:hsl(var(--border))] dark:border-slate-800 pb-3">
            <div>
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Suite
              </p>
              <h2 id="tools-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Built-In Tools
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Everything connected directly inside the app
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CAPABILITIES.map(({ title, description, icon: Icon, href, cta, badge }) => (
              <article
                key={title}
                className="derm-landing-card group rounded-xl border border-[color:hsl(var(--border))] dark:border-teal-900/70 bg-white/90 dark:bg-slate-900/80 hover:border-teal-500/45 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-teal-500/10 dark:bg-teal-500/15 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                        {title}
                      </h3>
                    </div>
                    <span className="font-mono-tech text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[color:hsl(var(--border))] dark:border-slate-700 whitespace-nowrap shrink-0">
                      {badge}
                    </span>
                  </div>
                  <p className="derm-pretty text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {description}
                  </p>
                </div>

                <footer>
                  <Link
                    href={href}
                    className="derm-card-link inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 group-hover:text-teal-500"
                  >
                    <span className="text-xs">{cta}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </footer>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive ABCDE Self-Check Guide */}
        <section id="abcde" aria-labelledby="abcde-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 border-b border-[color:hsl(var(--border))] dark:border-slate-800 pb-3">
            <div>
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Clinical Self-Check
              </p>
              <h2 id="abcde-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                The ABCDE Rule for Spots &amp; Moles
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Select a letter to review what dermatologists watch for
            </p>
          </div>

          <div className="derm-preview-surface rounded-2xl border border-teal-500/25 dark:border-teal-800/60 p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 grid grid-cols-5 gap-2" role="tablist" aria-label="ABCDE criteria">
              {ABCDE_GUIDE.map((item) => {
                const selected = item.letter === activeAbcde.letter
                return (
                  <button
                    key={item.letter}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => setActiveAbcdeLetter(item.letter)}
                    className={
                      selected
                        ? "rounded-xl py-3 flex flex-col items-center justify-center gap-0.5 bg-teal-500 text-white shadow-md transition-colors"
                        : "rounded-xl py-3 flex flex-col items-center justify-center gap-0.5 bg-slate-100 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border border-[color:hsl(var(--border))] dark:border-slate-800 hover:border-teal-500/50 transition-colors"
                    }
                  >
                    <span className="font-editorial italic text-2xl leading-none">
                      {item.letter}
                    </span>
                    <span className="text-[10px] font-medium opacity-85 truncate max-w-full px-1">
                      {item.title}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="md:col-span-7 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-xs px-2 py-0.5 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                  Criterion {activeAbcde.letter}
                </span>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {activeAbcde.title}
                </h3>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {activeAbcde.summary}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeAbcde.action}
              </p>
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section id="faq" aria-labelledby="faq-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 border-b border-[color:hsl(var(--border))] dark:border-slate-800 pb-3">
            <div>
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Answers
              </p>
              <h2 id="faq-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Frequently Asked Questions
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              How privacy, accuracy, and PDF export work
            </p>
          </div>

          <div className="space-y-3">
            {LANDING_FAQS.map((faq) => (
              <details
                key={faq.question}
                className="derm-faq-item rounded-xl border border-[color:hsl(var(--border))] dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 px-5 py-4"
              >
                <summary className="text-sm sm:text-base font-medium text-slate-900 dark:text-white">
                  <ChevronDown className="derm-faq-chevron h-4 w-4 text-teal-500 shrink-0" />
                  <span className="text-sm sm:text-base">{faq.question}</span>
                </summary>
                <p className="derm-pretty text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-3 pl-7">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing Call to Action + Educational Disclaimer */}
        <section className="space-y-5">
          <div className="derm-preview-surface rounded-2xl border border-teal-500/30 dark:border-teal-700/50 p-7 sm:p-10 text-center space-y-5">
            <h2 className="derm-balance font-bold text-slate-900 dark:text-white text-[clamp(1.5rem,1.2rem+1.4vw,2.15rem)] leading-tight">
              Ready to screen a spot{" "}
              <span className="font-editorial italic font-normal text-teal-600 dark:text-teal-400 [font-size:1.12em]">
                on your own terms?
              </span>
            </h2>
            <p className="derm-pretty text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
              Upload an existing skin photo, start a live camera capture, or inspect today&apos;s local UV exposure index.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="bg-teal-500 hover:bg-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium px-6 min-h-[2.75rem]"
              >
                <Link href="/upload" className="text-sm flex items-center gap-2">
                  <Upload className="h-4 w-4" />
                  <span className="text-sm">Start Skin Screening</span>
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-[color:hsl(var(--border))] dark:border-teal-800/80 dark:bg-slate-900/70 dark:hover:bg-slate-800/90 text-sm font-medium min-h-[2.75rem] px-5"
              >
                <Link href="/uv" className="text-sm flex items-center gap-2">
                  <Sun className="h-4 w-4 text-teal-500" />
                  <span className="text-sm">Check Today&apos;s UV Index</span>
                </Link>
              </Button>
            </div>
          </div>

          <div
            aria-label="Medical screening disclaimer"
            className="rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300/60 dark:border-amber-800/50 p-4 flex items-start gap-3"
          >
            <Info className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-200/90 leading-relaxed">
              Derm AI is an educational skin screening assistant and does not replace an in-person clinical evaluation by a qualified dermatologist or healthcare provider.
            </p>
          </div>
        </section>
      </div>

      <footer className="relative z-10 border-t border-[color:hsl(var(--border))] dark:border-slate-800/80 py-6 px-4 sm:px-6 bg-white/50 dark:bg-slate-950/50">
        <div className="container max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Derm AI &middot; Your personal skin health assistant
          </span>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
            {[
              { href: "/home", label: "Home" },
              { href: "/scan", label: "Camera Scan" },
              { href: "/upload", label: "Upload" },
              { href: "/uv", label: "UV Index" },
              { href: "/history", label: "History" },
              { href: "/settings", label: "Settings" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  )
}
