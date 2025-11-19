import React, { useEffect, useRef, useState, useCallback } from 'react';
import { DEFAULT_STROKE_WIDTH, PINCH_THRESHOLD, SMOOTHING_FACTOR } from '../constants';
import { Hands, Camera, Results } from '../types';
import Toolbar from './Toolbar';
import { analyzeWhiteboard } from '../services/geminiService';

const ARCanvas: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null); // Separate canvas for just ink
  const [currentColor, setCurrentColor] = useState<string>('#3b82f6');
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [isDrawing, setIsDrawing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // State to track current stroke being drawn
  const prevPointRef = useRef<{ x: number; y: number } | null>(null);

  // Initialize MediaPipe
  useEffect(() => {
    let camera: Camera | null = null;
    let hands: Hands | null = null;

    const onResults = (results: Results) => {
      if (!canvasRef.current || !drawingCanvasRef.current || !videoRef.current) return;
      
      const canvasCtx = canvasRef.current.getContext('2d');
      const drawingCtx = drawingCanvasRef.current.getContext('2d');
      
      if (!canvasCtx || !drawingCtx) return;

      // 1. Setup Canvas dimensions if mismatch
      if (canvasRef.current.width !== videoRef.current.videoWidth) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        drawingCanvasRef.current.width = videoRef.current.videoWidth;
        drawingCanvasRef.current.height = videoRef.current.videoHeight;
      }

      // 2. Clear main canvas and draw video feed (Background)
      canvasCtx.save();
      canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      // Mirror the video to feel like a mirror/whiteboard
      canvasCtx.translate(canvasRef.current.width, 0);
      canvasCtx.scale(-1, 1);
      canvasCtx.drawImage(results.image, 0, 0, canvasRef.current.width, canvasRef.current.height);
      canvasCtx.restore();

      // 3. Process Hands
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        
        // Index Finger Tip (8)
        const indexTip = landmarks[8];
        // Thumb Tip (4)
        const thumbTip = landmarks[4];

        // Convert normalized coords to pixel coords
        // Note: We mirrored the video draw, so we must mirror X coord for logic if we want it to match visual
        // MediaPipe returns coords relative to image source (which is usually not mirrored yet)
        // To align with the mirrored canvas draw:
        // pixelX = (1 - x) * width
        const width = canvasRef.current.width;
        const height = canvasRef.current.height;

        const x = (1 - indexTip.x) * width;
        const y = indexTip.y * height;

        const thumbX = (1 - thumbTip.x) * width;
        const thumbY = thumbTip.y * height;

        // Calculate Distance for Pinch
        const distance = Math.sqrt(Math.pow(x - thumbX, 2) + Math.pow(y - thumbY, 2)) / width; // Normalize by width roughly

        const isPinching = distance < PINCH_THRESHOLD;
        setIsDrawing(isPinching);

        // Draw Cursor on Main Canvas (UI only, not saved to drawing)
        canvasCtx.beginPath();
        canvasCtx.arc(x, y, isPinching ? 10 : 6, 0, 2 * Math.PI);
        canvasCtx.fillStyle = isPinching ? currentColor : 'rgba(255, 255, 255, 0.5)';
        canvasCtx.strokeStyle = 'white';
        canvasCtx.lineWidth = 2;
        canvasCtx.fill();
        canvasCtx.stroke();

        // Drawing Logic on "Ink" Canvas
        if (isPinching) {
          if (prevPointRef.current) {
            // Smooth line
            drawingCtx.beginPath();
            drawingCtx.moveTo(prevPointRef.current.x, prevPointRef.current.y);
            
            // Simple smoothing by interpolating
            // In a real app, we might use quadratic curves for better smoothing
            drawingCtx.lineTo(x, y);
            
            drawingCtx.strokeStyle = currentColor;
            drawingCtx.lineWidth = DEFAULT_STROKE_WIDTH;
            drawingCtx.lineCap = 'round';
            drawingCtx.lineJoin = 'round';
            drawingCtx.stroke();
          }
          prevPointRef.current = { x, y };
        } else {
          prevPointRef.current = null;
        }
      } else {
        setIsDrawing(false);
        prevPointRef.current = null;
      }

      // 4. Composite the "Ink" onto the Main View
      // We draw the drawingCanvas ON TOP of the video feed in the main canvas
      canvasCtx.drawImage(drawingCanvasRef.current, 0, 0);
    };

    // Initialize MediaPipe Hands
    if (window.Hands) {
      hands = new window.Hands({
        locateFile: (file) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        },
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      hands.onResults(onResults);

      if (videoRef.current) {
        camera = new window.Camera(videoRef.current, {
          onFrame: async () => {
            if (videoRef.current && hands) {
              await hands.send({ image: videoRef.current });
            }
          },
          width: 1280,
          height: 720,
        });
        
        camera.start()
          .then(() => setIsModelLoading(false))
          .catch(err => console.error("Camera start failed:", err));
      }
    }

    return () => {
        if (camera) camera.stop();
        if (hands) hands.close();
    };
  }, [currentColor]);

  const handleClear = useCallback(() => {
    if (drawingCanvasRef.current) {
      const ctx = drawingCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, drawingCanvasRef.current.width, drawingCanvasRef.current.height);
      }
    }
    setAnalysisResult(null);
  }, []);

  const handleAnalyze = useCallback(async () => {
    if (!drawingCanvasRef.current) return;

    setIsAnalyzing(true);
    setAnalysisResult(null);

    try {
      // We want to send just the ink, but it's transparent.
      // Gemini works better if we composite it over a dark background or white background depending on contrast.
      // Let's create a temporary canvas to flatten it.
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = drawingCanvasRef.current.width;
      tempCanvas.height = drawingCanvasRef.current.height;
      const tempCtx = tempCanvas.getContext('2d');
      
      if (tempCtx) {
        // Fill black background
        tempCtx.fillStyle = '#000000';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        // Draw the ink
        tempCtx.drawImage(drawingCanvasRef.current, 0, 0);
        
        const base64 = tempCanvas.toDataURL('image/png');
        const result = await analyzeWhiteboard(base64);
        setAnalysisResult(result);
      }
    } catch (error) {
        console.error(error);
        setAnalysisResult("Failed to analyze. Check console.");
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-900">
      {/* Hidden Video Element for Input */}
      <video
        ref={videoRef}
        className="hidden"
        playsInline
      />

      {/* Off-screen Canvas for Ink Persistance */}
      <canvas ref={drawingCanvasRef} className="hidden" />

      {/* Main AR Display Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 w-full h-full object-cover"
      />

      {/* Loading State */}
      {isModelLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90 z-50">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <h2 className="text-xl font-bold text-white">Initializing AirCanvas...</h2>
            <p className="text-slate-400 text-sm mt-2">Please allow camera access.</p>
          </div>
        </div>
      )}

      {/* Analysis Result Modal */}
      {analysisResult && (
        <div className="absolute top-20 left-1/2 transform -translate-x-1/2 w-[90%] max-w-2xl bg-black/80 backdrop-blur-xl border border-white/20 p-6 rounded-2xl shadow-2xl z-40 animate-fade-in-up">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">Gemini Insight</h3>
            <button 
              onClick={() => setAnalysisResult(null)}
              className="text-white/50 hover:text-white"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="prose prose-invert max-w-none text-sm md:text-base max-h-[60vh] overflow-y-auto">
            {analysisResult.split('\n').map((line, i) => (
              <p key={i} className="mb-2">{line}</p>
            ))}
          </div>
        </div>
      )}

      {/* UI Overlay */}
      <div className="absolute top-6 left-6 z-10">
        <h1 className="text-2xl font-black tracking-tighter text-white drop-shadow-md">
          AIR<span className="text-blue-500">CANVAS</span>
        </h1>
        <p className="text-xs text-white/60 mt-1 font-mono">Pinch thumb & index to draw</p>
      </div>

      <Toolbar
        currentColor={currentColor}
        setColor={setCurrentColor}
        onClear={handleClear}
        onAnalyze={handleAnalyze}
        isAnalyzing={isAnalyzing}
        isDrawing={isDrawing}
      />
    </div>
  );
};

export default ARCanvas;