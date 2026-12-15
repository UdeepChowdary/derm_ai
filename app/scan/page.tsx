"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ArrowLeft, Camera, AlertTriangle } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useRef } from "react"
import { LoadingLogo } from "@/components/loading-logo"
import { useHistory } from "@/components/history-provider"
import { analyzeSkinImage, isSkinAnalysisResult, isNonSkinImageResult } from "@/lib/analyze-skin"
import { useToast } from "@/hooks/use-toast"
import * as tf from '@tensorflow/tfjs';
import * as faceLandmarksDetection from '@tensorflow-models/face-landmarks-detection';
import '@tensorflow/tfjs-backend-webgl';

export default function ScanPage() {
  const router = useRouter()
  const { addReport } = useHistory()
  const { toast } = useToast()
  const [showCamera, setShowCamera] = useState(true)
  const [capturedImage, setCapturedImage] = useState<string | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState<any>(null)
  const [showNonSkinPopup, setShowNonSkinPopup] = useState(false)
  const [nonSkinMessage, setNonSkinMessage] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const detectorRef = useRef<faceLandmarksDetection.FaceLandmarksDetector | null>(null)

  // Open camera on mount
  React.useEffect(() => {
    let videoElement = videoRef.current
    if (showCamera && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: { ideal: "environment" }, // Prefer back camera
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      })
        .then((stream) => {
          if (videoRef.current) {
            videoElement = videoRef.current
            videoRef.current.srcObject = stream
            videoRef.current.play().catch((e) => {
              if (e.name !== "AbortError") {
                console.error("Video play error:", e)
              }
            })
          }
        })
        .catch(() => {
          setShowCamera(false)
        })
    }
    // Cleanup on unmount
    return () => {
      if (videoElement && videoElement.srcObject) {
        const stream = videoElement.srcObject as MediaStream
        stream.getTracks().forEach((track) => track.stop())
      }
    }
  }, [showCamera])

  // Trigger analysis when an image is captured
  React.useEffect(() => {
    if (capturedImage) {
      analyzeImage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturedImage]);

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current
      const canvas = canvasRef.current
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL("image/png")
        setCapturedImage(dataUrl)
        setShowCamera(false)
        // Stop the camera
        const stream = video.srcObject as MediaStream
        if (stream) {
          stream.getTracks().forEach((track) => track.stop())
        }
      }
    }
  }

  const analyzeImage = async () => {
    if (!capturedImage) {
      toast({
        title: "No Image",
        description: "Please capture an image first.",
        variant: "destructive",
      })
      return
    }
    setIsAnalyzing(true)
    try {
      // Pre-process: try to crop to face to improve skin detection accuracy
      const processedImage = await cropFace(capturedImage)
      const result = await analyzeSkinImage(processedImage)

      if (isNonSkinImageResult(result)) {
        setNonSkinMessage(result.message)
        setShowNonSkinPopup(true)
        setIsAnalyzing(false)
        return
      }

      if (isSkinAnalysisResult(result)) {
        setAnalysis(result)
        if (result.warning) {
          toast({
            title: 'Analysis Warning',
            description: result.warning,
            variant: 'default',
          });
        }
      
        // At this point, we know it's a SkinAnalysisResult
        const reportData = {
          id: result.id || `report-${Date.now()}`,
          date: new Date().toISOString(),
          condition: result.condition || 'Unknown Condition',
          description: result.description || 'No description available',
          severity: result.severity || 'Moderate',
          riskScore: result.riskScore,
          confidence: result.confidence,
          differentials: result.differentials,
          modelUsed: result.modelUsed,
          recommendations: result.recommendations || [
            'Consult with a dermatologist for a professional evaluation.',
            'Monitor the area for any changes in size, shape, or color.'
          ],
          conditionDetails: result.conditionDetails,
          preventionTips: result.preventionTips,
          additionalNotes: result.additionalNotes,
          imageUrl: capturedImage,
          warning: result.warning,
        };
      
        // Wait for the report to be added before redirecting
        await new Promise<void>((resolve) => {
          addReport(reportData);
          // Give it a small delay to ensure state is updated
          setTimeout(resolve, 100);
        });
      
        router.push(`/report/${reportData.id}`);
      }
    } catch (error) {
      console.error('Failed to analyze image:', error)
      toast({
        title: "Analysis Failed",
        description: "Could not analyze the image. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleNonSkinPopupClose = () => {
    setShowNonSkinPopup(false)
    setCapturedImage(null)
    router.push('/home')
  }

  // Helper: crop the image to the detected face bounding box (returns original if detection fails)
  const cropFace = async (dataUrl: string): Promise<string> => {
    try {
      // Lazily load detector
      if (!detectorRef.current) {
        await tf.setBackend('webgl')
        const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh
        detectorRef.current = await faceLandmarksDetection.createDetector(model, {
          runtime: 'tfjs',
          maxFaces: 1,
          refineLandmarks: false,
        })
      }
      const detector = detectorRef.current!

      // Create an Image element
      const img = new Image()
      img.src = dataUrl

      await new Promise<void>((res, rej) => {
        img.onload = () => res()
        img.onerror = () => rej()
      })

      // Create temporary canvas to run detection on image
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = img.width
      tempCanvas.height = img.height
      const tctx = tempCanvas.getContext('2d')!
      tctx.drawImage(img, 0, 0, img.width, img.height)

      const faces = await detector.estimateFaces(tempCanvas)

      if (faces.length && (faces[0] as any).box) {
        const { xMin, yMin, xMax, yMax } = (faces[0] as any).box
        const w = xMax - xMin
        const h = yMax - yMin
        // Clamp values
        if (w > 20 && h > 20) {
          const faceCanvas = document.createElement('canvas')
          faceCanvas.width = w
          faceCanvas.height = h
          const fctx = faceCanvas.getContext('2d')!
          fctx.drawImage(tempCanvas, xMin, yMin, w, h, 0, 0, w, h)
          return faceCanvas.toDataURL('image/png')
        }
      }
    } catch (err) {
      console.warn('Face crop failed, using original image', err)
    }
    return dataUrl
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-900 relative">
      {/* Background Pattern */}
      <div
        className="absolute inset-0 z-0 opacity-5 dark:opacity-3 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M11 18c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm48 25c3.866 0 7-3.134 7-7s-3.134-7-7-7-7 3.134-7 7 3.134 7 7 7zm-43-7c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm63 31c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM34 90c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zm56-76c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3zM12 86c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm28-65c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm23-11c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-6 60c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm29 22c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zM32 63c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm57-13c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm-9-21c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM60 91c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM35 41c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2zM12 60c1.105 0 2-.895 2-2s-.895-2-2-2-2 .895-2 2 .895 2 2 2z' fill='%230f766e' fillOpacity='1' fillRule='evenodd'/%3E%3C/svg%3E")`,
          backgroundSize: "300px 300px",
        }}
      ></div>
      <header className="p-4 flex items-center border-b border-slate-200 dark:border-slate-800 relative z-10">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label="Go back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="ml-4 text-xl font-semibold text-slate-900 dark:text-white">Scan Skin Condition</h1>
      </header>
      <main className="flex-1 flex flex-col items-center justify-center py-8 px-4 relative z-10">
        <Card className="w-full max-w-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg">
          <CardContent className="flex flex-col items-center p-6">
            {showCamera && (
              <div className="w-full flex flex-col items-center gap-4">
                <div className="relative w-full max-w-[340px] aspect-square">
                  <video ref={videoRef} className="rounded-xl w-full h-full object-cover bg-black" autoPlay playsInline muted>
                    <track kind="captions" />
                  </video>
                  {/* Framing Guide Overlay */}
                  <div className="absolute inset-0 pointer-events-none rounded-xl border-2 border-white/30">
                    <div className="absolute inset-[15%] border-2 border-dashed border-teal-400/80 rounded-lg flex items-center justify-center">
                      <span className="text-white/80 text-xs font-medium bg-black/40 px-2.5 py-1 rounded">Position condition here</span>
                    </div>
                  </div>
                </div>
                <Button onClick={capturePhoto} className="bg-teal-500 hover:bg-teal-600 dark:bg-teal-600 dark:hover:bg-teal-700 text-white w-full max-w-[340px] py-5">
                  <Camera className="mr-2 h-5 w-5" /> Capture Image
                </Button>
                <canvas ref={canvasRef} className="hidden" />
              </div>
            )}
            {!showCamera && !capturedImage && (
              <div className="w-full text-center py-6 space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-400">
                  <Camera className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Camera Unavailable</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Please allow camera access or upload an existing photo instead.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Button variant="outline" className="flex-1" onClick={() => setShowCamera(true)}>
                    Retry Camera
                  </Button>
                  <Button className="flex-1 bg-teal-500 hover:bg-teal-600 dark:bg-teal-600 dark:hover:bg-teal-700 text-white" onClick={() => router.push("/upload")}>
                    Upload Photo
                  </Button>
                </div>
              </div>
            )}
            {capturedImage && isAnalyzing && (
              <div className="w-full flex flex-col items-center gap-4 relative">
                <img src={capturedImage} alt="Captured" className="rounded-xl w-full max-w-[340px] aspect-square object-cover opacity-60" />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <LoadingLogo size="md" />
                  <div className="mt-4 text-lg font-medium text-white drop-shadow text-center">Analyzing skin condition...</div>
                </div>
              </div>
            )}

            {capturedImage && !isAnalyzing && analysis && (
              <div className="flex flex-col items-center w-full max-w-md mx-auto mt-4">
                {/* Image */}
                <img src={analysis.imageUrl} alt="Analyzed" className="rounded-xl w-[320px] h-[320px] object-cover mb-4 border-2 border-slate-200 dark:border-slate-800 shadow-lg" />
                {/* Date/Time */}
                <div className="text-slate-500 dark:text-slate-400 text-sm mb-4 flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  {new Date().toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
                {/* Diagnosis Card */}
                <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-4 w-full">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white mb-1">Diagnosis</CardTitle>
                    <div className="text-teal-600 dark:text-teal-400 font-semibold text-lg mb-1">
                      <span>{analysis.condition || analysis.name}</span>
                    </div>
                    <CardDescription className="text-slate-600 dark:text-slate-400 mb-2">{analysis.description}</CardDescription>
                    <div className="text-slate-700 dark:text-slate-300 text-sm"><span className="font-semibold">Severity</span><br />{analysis.severity}</div>
                  </CardHeader>
                </Card>
                {/* Recommendations Card */}
                <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-4 w-full">
                  <CardHeader>
                    <CardTitle className="text-slate-900 dark:text-white mb-1">Recommendations</CardTitle>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <ol className="list-none pl-0 space-y-2">
                      {analysis.recommendations.map((rec: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span className="flex items-center justify-center h-6 w-6 rounded-full bg-teal-600 text-white font-bold text-sm mt-0.5">{idx + 1}</span>
                          <span className="text-slate-700 dark:text-slate-300">{rec}</span>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>
                {/* AI Disclaimer */}
                <div className="w-full mb-4">
                  <div className="bg-amber-900/80 border border-amber-700 text-amber-200 rounded-lg px-4 py-3 text-sm flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M12 20a8 8 0 100-16 8 8 0 000 16z" /></svg>
                    <span>This report is generated by AI and is not a definitive diagnosis. Please consult with a healthcare professional for proper medical advice.</span>
                  </div>
                </div>
                {/* Share Button */}
                <Button className="w-full bg-teal-600 text-white text-base font-semibold py-6 rounded-xl shadow-lg hover:bg-teal-700 transition">Share with Healthcare Provider</Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Non-skin Image Popup */}
      {showNonSkinPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-slate-800 rounded-lg p-6 max-w-sm w-full mx-4 shadow-xl">
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/50 mb-4">
                <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Not a Skin Image
              </h3>
              <p className="text-slate-600 dark:text-slate-300 mb-6">
                {nonSkinMessage || 'This image does not contain human skin and cannot be analyzed. Please take a clear photo of a skin condition.'}
              </p>
              <Button
                onClick={handleNonSkinPopupClose}
                className="w-full bg-red-600 hover:bg-red-700 text-white"
              >
                OK, I understand
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}