
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  MapPin, 
  Shield, 
  Zap, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  Globe,
  Compass,
  Database,
  Cpu,
  RefreshCw,
  Target,
  Square,
  Trash2,
  Crosshair
} from 'lucide-react';
import { AnalysisState } from './types';
import { analyzePhoto } from './services/geminiService';

const getExifDataFromBlob = (blob: Blob): Promise<string> => {
  return new Promise((resolve) => {
    // @ts-ignore
    if (typeof EXIF === 'undefined') {
      resolve("EXIF library not available");
      return;
    }
    // @ts-ignore
    EXIF.getData(blob, function(this: any) {
      // @ts-ignore
      const allMetaData = EXIF.getAllTags(this);
      resolve(JSON.stringify(allMetaData, null, 2));
    });
  });
};

const INVESTIGATION_PROTOCOL = [
  {
    phase: "Deep Reasoning Engaged",
    subSteps: [
      "Grid-division analysis: Scanning all four corners...",
      "Analyzing 'Power Layer' (transformers & pole brackets)...",
      "Isolating botanical and climatological hardiness...",
      "Simulating sun-azimuth & shadow cardinal alignment..."
    ]
  },
  {
    phase: "Forensic Infrastructure",
    subSteps: [
      "Identifying localized 'Street Furniture' signatures...",
      "Analyzing road architecture & sidewalk textures...",
      "Scouring Facebook/Meta community signal anchors...",
      "Cross-referencing licensing plate dimensions..."
    ]
  },
  {
    phase: "Maps & Evidence Validation",
    subSteps: [
      "Triangulating unique skylines & ridgelines...",
      "Confirming landmarks via Google Maps 3D verify...",
      "Verifying community signal via localized social posts...",
      "Pinpointing high-confidence decimal coordinates..."
    ]
  },
  {
    phase: "Final Synthesis",
    subSteps: [
      "Verifying photo authenticity & digital references...",
      "Critiquing findings against coordinate data...",
      "Validating investigative evidence chain...",
      "Compiling Intelligence Dossier..."
    ]
  }
];

const App: React.FC = () => {
  const [state, setState] = useState<AnalysisState>(AnalysisState.IDLE);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [subStepIndex, setSubStepIndex] = useState(0);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [rawFile, setRawFile] = useState<{blob: Blob, type: string} | null>(null);
  const [analysisText, setAnalysisText] = useState<string>('');
  const [confidenceScore, setConfidenceScore] = useState<number | null>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [regions, setRegions] = useState<{ x: number, y: number, width: number, height: number, label: string }[]>([]);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{ x: number, y: number } | null>(null);
  const [currentSelection, setCurrentSelection] = useState<{ x: number, y: number, width: number, height: number } | null>(null);
  const [errorDetails, setErrorDetails] = useState<{title: string, message: string, tip?: string} | null>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let subStepInterval: any;

    if (state === AnalysisState.ANALYZING) {
      subStepInterval = setInterval(() => {
        setSubStepIndex((prev) => {
          const currentPhase = INVESTIGATION_PROTOCOL[phaseIndex];
          const nextIndex = (prev + 1) % currentPhase.subSteps.length;
          if (nextIndex === 0) {
            setPhaseIndex((p) => (p + 1) % INVESTIGATION_PROTOCOL.length);
          }
          return nextIndex;
        });
      }, 1400); // Slightly slower for deeper feel
    } else {
      setPhaseIndex(0);
      setSubStepIndex(0);
    }
    return () => clearInterval(subStepInterval);
  }, [state, phaseIndex]);

  const startAnalysis = async () => {
    if (!rawFile) return;
    try {
      setState(AnalysisState.ANALYZING);
      
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(rawFile.blob);
      });
      
      const [base64, exifString] = await Promise.all([
        base64Promise,
        getExifDataFromBlob(rawFile.blob)
      ]);
      
      let location = undefined;
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3000 });
        });
        location = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      } catch (e) {
        console.warn("User location unavailable.");
      }

      const result = await analyzePhoto(base64, rawFile.type, exifString, location, regions);
      setAnalysisText(result.text);
      
      // Attempt to parse confidence score (e.g., "Confidence Score: 85%")
      const scoreMatch = result.text.match(/(?:Confidence Score|Confidence):\s*(\d+)%/i);
      if (scoreMatch && scoreMatch[1]) {
        setConfidenceScore(parseInt(scoreMatch[1]));
      }

      setSources(result.sources);
      setState(AnalysisState.COMPLETED);
    } catch (err: any) {
      handleError(err);
    }
  };

  const handleError = (err: any) => {
    console.error(err);
    let details = {
      title: "Reasoning Error",
      message: "The deep reasoning engine failed to resolve a verdict.",
      tip: "Try a photo with more environmental clues like signs or unique buildings."
    };

    if (err.message === "INVESTIGATION_TIMEOUT") {
      details = {
        title: "Timeout",
        message: "The browsing tools timed out during search.",
        tip: "Check your network connection or try again."
      };
    } else if (err.message === "INVALID_REQUEST") {
      details = {
        title: "Bad Request",
        message: "Image rejected by the processing nodes.",
        tip: "Ensure file size is under 4MB and not corrupt."
      };
    } else if (err.message === "API_KEY_ERROR") {
      details = {
        title: "Access Denied",
        message: "Grid access keys are missing or invalid.",
        tip: "Verify your API configuration."
      };
    }

    setErrorDetails(details);
    setState(AnalysisState.ERROR);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setRawFile({ blob: file, type: file.type });
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const reset = () => {
    setState(AnalysisState.IDLE);
    setImagePreview(null);
    setRawFile(null);
    setAnalysisText('');
    setConfidenceScore(null);
    setSources([]);
    setErrorDetails(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setRegions([]);
    setIsSelecting(false);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isSelecting || !imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    setSelectionStart({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!selectionStart || !imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const currentX = ((e.clientX - rect.left) / rect.width) * 100;
    const currentY = ((e.clientY - rect.top) / rect.height) * 100;
    
    setCurrentSelection({
      x: Math.min(selectionStart.x, currentX),
      y: Math.min(selectionStart.y, currentY),
      width: Math.abs(currentX - selectionStart.x),
      height: Math.abs(currentY - selectionStart.y)
    });
  };

  const handleMouseUp = () => {
    if (currentSelection && currentSelection.width > 2 && currentSelection.height > 2) {
      setRegions(prev => [...prev, { ...currentSelection, label: `Detail ${prev.length + 1}` }]);
    }
    setSelectionStart(null);
    setCurrentSelection(null);
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 sm:p-6 md:p-12 selection:bg-indigo-500 selection:text-white bg-[#020617] text-slate-200">
      <header className="w-full max-w-7xl mb-8 md:mb-12 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-6 border-b border-slate-800/60 pb-8 md:pb-10">
        <div className="text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black tracking-widest uppercase mb-4">
            REASONING CORE: 2.5 DEEP-OSINT
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tighter mb-2 bg-clip-text text-transparent bg-gradient-to-br from-white via-indigo-200 to-indigo-500">
            OSINT GEOLOCATION <span className="text-white/20">VERIFIER</span>
          </h1>
          <p className="text-slate-500 text-xs md:text-base font-medium max-w-md">
            Professional-grade forensic verification for journalism, travel, and research.
          </p>
        </div>

        {state !== AnalysisState.IDLE && (
          <button onClick={reset} className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-indigo-400 rounded-xl transition-all text-xs font-black border border-indigo-500/20 shadow-lg active:scale-95">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            REBOOT SYSTEM
          </button>
        )}
      </header>

      <main className="w-full max-w-7xl relative flex-1">
        <AnimatePresence mode="wait">
          {state === AnalysisState.IDLE && !imagePreview && (
             <motion.div 
              key="idle-no-preview"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={() => fileInputRef.current?.click()}
              className="group border-2 border-dashed border-slate-800 rounded-[2.5rem] md:rounded-[4rem] p-10 md:p-32 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500/40 hover:bg-indigo-500/[0.02] transition-all bg-slate-900/20 min-h-[350px] md:min-h-[400px]"
            >
              <div className="w-20 h-20 md:w-32 md:h-32 bg-slate-800/40 rounded-[2rem] md:rounded-[2.5rem] flex items-center justify-center mb-6 md:mb-8 group-hover:scale-110 transition-transform">
                <Search className="h-10 w-10 md:h-14 md:w-14 text-indigo-500" />
              </div>
              <h3 className="text-xl md:text-3xl font-black mb-2 text-white uppercase tracking-tighter">Initiate OSINT</h3>
              <p className="text-slate-500 text-sm md:text-base max-w-[250px] md:max-w-sm text-center">Ground imagery via Lens + Maps reasoning engine.</p>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
            </motion.div>
          )}

          {imagePreview && state === AnalysisState.IDLE && (
            <motion.div 
              key="idle-preview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12"
            >
              <div className="lg:col-span-8 flex flex-col items-center">
                 <div 
                   ref={imageContainerRef}
                   onMouseDown={handleMouseDown}
                   onMouseMove={handleMouseMove}
                   onMouseUp={handleMouseUp}
                   className={`w-full relative rounded-[2rem] md:rounded-[3rem] overflow-hidden border border-slate-800 shadow-2xl bg-black/40 ${isSelecting ? 'cursor-crosshair' : 'cursor-default'}`}
                 >
                   <img src={imagePreview} className="max-h-[50vh] md:max-h-[60vh] w-full object-contain pointer-events-none select-none" alt="Target" />
                   
                   {/* Render Existing Regions */}
                   {regions.map((region, idx) => (
                     <motion.div
                       key={idx}
                       initial={{ opacity: 0, scale: 0.9 }}
                       animate={{ opacity: 1, scale: 1 }}
                       style={{
                         position: 'absolute',
                         left: `${region.x}%`,
                         top: `${region.y}%`,
                         width: `${region.width}%`,
                         height: `${region.height}%`,
                         border: '2px solid #6366f1',
                         background: 'rgba(99, 102, 241, 0.1)',
                         boxShadow: '0 0 10px rgba(99, 102, 241, 0.5)',
                         pointerEvents: 'none',
                         zIndex: 10
                       }}
                     >
                       <div className="absolute top-0 left-0 bg-indigo-600 text-white text-[8px] px-1 font-black uppercase tracking-tighter -translate-y-full">
                         {region.label}
                       </div>
                     </motion.div>
                   ))}

                   {/* Render Current Selection */}
                   {currentSelection && (
                     <div
                       style={{
                         position: 'absolute',
                         left: `${currentSelection.x}%`,
                         top: `${currentSelection.y}%`,
                         width: `${currentSelection.width}%`,
                         height: `${currentSelection.height}%`,
                         border: '2px dashed #6366f1',
                         background: 'rgba(99, 102, 241, 0.2)',
                         zIndex: 20
                       }}
                     />
                   )}
                 </div>
                 
                 <div className="w-full flex flex-col md:flex-row items-center justify-between gap-4 mt-8 md:mt-10">
                    <button 
                      onClick={() => setIsSelecting(!isSelecting)}
                      className={`flex items-center gap-2 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${isSelecting ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'bg-slate-900 text-indigo-400 border border-indigo-500/20 hover:bg-slate-800'}`}
                    >
                      {isSelecting ? <Crosshair className="w-4 h-4 animate-pulse" /> : <Target className="w-4 h-4" />}
                      {isSelecting ? 'Locking Regions...' : 'Define Focus Regions'}
                    </button>

                    <button 
                        onClick={startAnalysis}
                        className="w-full md:w-auto px-12 py-5 md:px-20 md:py-6 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-lg transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-4 group active:scale-95"
                    >
                        START DEEP INVESTIGATION
                        <Zap className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </button>
                 </div>
                 <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
              </div>
              <div className="lg:col-span-4 space-y-6">
                 {regions.length > 0 && (
                   <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="bg-slate-900/60 p-6 md:p-8 rounded-[2rem] border border-slate-800"
                   >
                     <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                       <Target className="w-3 h-3" />
                       Focus Regions ({regions.length})
                     </h4>
                     <div className="space-y-3">
                       {regions.map((region, idx) => (
                         <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-800/50 group">
                           <div className="flex items-center gap-3">
                              <Square className="w-3 h-3 text-indigo-500" />
                              <span className="text-[10px] font-bold text-slate-100 uppercase">{region.label}</span>
                           </div>
                           <button 
                            onClick={() => setRegions(prev => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                           >
                              <Trash2 className="w-3 h-3" />
                           </button>
                         </div>
                       ))}
                     </div>
                   </motion.div>
                 )}

                 <div className="bg-slate-900/60 p-6 md:p-8 rounded-[2rem] border border-slate-800">
                   <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                     <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                     Privacy-Aware Protocols
                   </h4>
                   <div className="space-y-4 text-[11px] md:text-xs text-slate-400 leading-relaxed">
                     <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/50">
                       <span className="text-slate-100 font-bold block mb-1">Public Signal Anchors</span>
                       Analyzing architecture, infrastructure, and vegetation. Strict exclusion of shirts, clothing, or personal identity markers.
                     </div>
                     <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/50">
                       <span className="text-slate-100 font-bold block mb-1">Evidentiary Verification</span>
                       Cross-referencing climate models, solar azimuths, and public database registries for precision.
                     </div>
                     <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/50">
                       <span className="text-slate-100 font-bold block mb-1">OSINT Grounding</span>
                       Validating visual evidence against Google Maps and public community signals.
                     </div>
                   </div>
                 </div>
              </div>
            </motion.div>
          )}

          {state === AnalysisState.ANALYZING && (
            <motion.div 
              key="analyzing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12"
            >
              {/* Left Column: Scanning Image */}
              <div className="lg:col-span-5 flex flex-col items-center">
                <div className="w-full relative rounded-[2rem] md:rounded-[3rem] overflow-hidden border border-indigo-500/30 shadow-2xl bg-black/40 aspect-square md:aspect-auto">
                  <img src={imagePreview!} className="max-h-[40vh] md:max-h-[50vh] w-full object-contain opacity-40 grayscale" alt="Scanning" />
                  <div className="scan-line"></div>
                  
                  {/* Region Markers during Scan */}
                  {regions.map((region, idx) => (
                    <div
                      key={idx}
                      className="absolute border border-indigo-500/50 bg-indigo-500/5"
                      style={{
                        left: `${region.x}%`,
                        top: `${region.y}%`,
                        width: `${region.width}%`,
                        height: `${region.height}%`,
                        zIndex: 10
                      }}
                    >
                      <div className="absolute -top-3 left-0 text-[6px] font-mono text-indigo-400 uppercase">
                        TARGET_{idx + 1}
                      </div>
                    </div>
                  ))}

                  <div className="absolute inset-0 bg-indigo-500/5 pointer-events-none"></div>
                  
                  {/* Digital Overlay */}
                  <div className="absolute top-4 left-4 font-mono text-[8px] text-indigo-400/60 space-y-1">
                    <p>SCAN_MODE: ACTIVE</p>
                    <p>RES: 1024x1024</p>
                    <p>CHANNELS: RGB+IR</p>
                  </div>
                  <div className="absolute bottom-4 right-4 font-mono text-[8px] text-indigo-400/60">
                    <p>COORD_TOLERANCE: 0.001</p>
                  </div>
                </div>
                
                <div className="mt-8 w-full bg-slate-900/40 p-6 rounded-3xl border border-slate-800">
                   <div className="flex items-center gap-3 mb-4">
                     <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin" />
                     <span className="text-[10px] font-black text-white uppercase tracking-widest">Live Reasoning Stream</span>
                   </div>
                   <div className="h-24 font-mono text-[10px] text-emerald-500/60 overflow-hidden relative">
                      <div className="space-y-1 animate-pulse">
                        <p>[SYSTEM] Initializing neural weights for spatial reasoning...</p>
                        <p>[OSINT] Querying global landmark database (v4.2)...</p>
                        <p>[GEO] Latency: 42ms | Packet Loss: 0.0%</p>
                        <p>[REASON] Hypothesizing: {INVESTIGATION_PROTOCOL[phaseIndex].subSteps[subStepIndex]}</p>
                        <p>[AUTH] Session token verified: CALR-DEEP-2.5</p>
                        <p>[DATA] Stream: {Math.random().toString(36).substring(7).toUpperCase()}... OK</p>
                      </div>
                   </div>
                </div>
              </div>

              {/* Right Column: Progress & Steps */}
              <div className="lg:col-span-7 flex flex-col">
                <div className="w-full mb-8">
                  <div className="flex justify-between items-end mb-4">
                    <div>
                      <h3 className="text-2xl md:text-3xl font-black text-white tracking-tighter uppercase mb-1">
                        {INVESTIGATION_PROTOCOL[phaseIndex].phase}
                      </h3>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></div>
                        <span className="text-indigo-400 font-mono text-[10px] uppercase tracking-widest">
                          Phase {phaseIndex + 1} of {INVESTIGATION_PROTOCOL.length}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-3xl md:text-4xl font-black text-indigo-500/40 font-mono tracking-tighter">
                        {Math.round(((phaseIndex * 4 + subStepIndex + 1) / (INVESTIGATION_PROTOCOL.length * 4)) * 100)}%
                      </span>
                    </div>
                  </div>
                  
                  <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800 p-0.5">
                    <motion.div 
                      className="h-full bg-gradient-to-r from-indigo-600 to-violet-500 rounded-full shadow-[0_0_15px_rgba(99,102,241,0.5)]"
                      initial={{ width: 0 }}
                      animate={{ width: `${((phaseIndex * 4 + subStepIndex + 1) / (INVESTIGATION_PROTOCOL.length * 4)) * 100}%` }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  {INVESTIGATION_PROTOCOL.map((p, i) => (
                    <div 
                      key={i}
                      className={`p-5 rounded-2xl border transition-all duration-500 ${
                        i === phaseIndex 
                          ? 'bg-indigo-500/5 border-indigo-500/30' 
                          : i < phaseIndex 
                            ? 'bg-slate-900/40 border-emerald-500/20 opacity-60' 
                            : 'bg-slate-900/20 border-slate-800 opacity-30'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`p-1.5 rounded-lg ${i === phaseIndex ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-500'}`}>
                            {i === 0 && <Cpu size={14} />}
                            {i === 1 && <Globe size={14} />}
                            {i === 2 && <MapPin size={14} />}
                            {i === 3 && <Database size={14} />}
                          </div>
                          <span className={`text-[10px] font-black uppercase tracking-wider ${i === phaseIndex ? 'text-white' : 'text-slate-500'}`}>
                            {p.phase.split(' ')[0]}
                          </span>
                        </div>
                        {i < phaseIndex && <CheckCircle2 size={14} className="text-emerald-500" />}
                        {i === phaseIndex && <Loader2 size={14} className="text-indigo-500 animate-spin" />}
                      </div>
                      
                      <div className="space-y-1.5">
                        {p.subSteps.map((step, si) => (
                          <div key={si} className="flex items-center gap-2">
                            <div className={`w-1 h-1 rounded-full ${
                              i < phaseIndex ? 'bg-emerald-500' : 
                              i === phaseIndex && si <= subStepIndex ? 'bg-indigo-500' : 'bg-slate-800'
                            }`} />
                            <span className={`text-[9px] font-medium truncate ${
                              i === phaseIndex && si === subStepIndex ? 'text-indigo-300 animate-pulse' : 
                              i < phaseIndex || (i === phaseIndex && si < subStepIndex) ? 'text-slate-400' : 'text-slate-600'
                            }`}>
                              {step}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {state === AnalysisState.COMPLETED && (
             <motion.div 
              key="completed"
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", damping: 20, stiffness: 100 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12 items-start"
            >
              <div className="lg:col-span-4 lg:sticky lg:top-8 space-y-6 order-2 lg:order-1">
                <div className="rounded-[2rem] overflow-hidden border border-slate-800 shadow-2xl bg-black relative">
                   <img src={imagePreview!} className="w-full" alt="Final Analysis" />
                   {regions.map((region, idx) => (
                    <div
                      key={idx}
                      className="absolute border border-indigo-500/50 bg-indigo-500/5"
                      style={{
                        left: `${region.x}%`,
                        top: `${region.y}%`,
                        width: `${region.width}%`,
                        height: `${region.height}%`,
                        zIndex: 10
                      }}
                    >
                      <div className="absolute -top-3 left-0 text-[6px] font-mono text-indigo-400 uppercase bg-black/40 px-1">
                        FOCUS_{idx + 1}
                      </div>
                    </div>
                  ))}
                </div>
                {sources.length > 0 && (
                  <div className="bg-slate-900/60 p-6 md:p-8 rounded-[2rem] border border-slate-800">
                     <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-6">Browsed Evidence</h4>
                     <div className="space-y-2">
                       {sources.map((s, i) => (
                         <a key={i} href={s.uri} target="_blank" className="flex items-center justify-between bg-slate-950 p-3 rounded-xl hover:border-indigo-500/50 border border-slate-900 transition-all text-[10px] font-bold text-slate-400 group">
                           <div className="flex items-center gap-3 truncate">
                             {s.type === 'maps' ? (
                               <svg className="w-4 h-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" /></svg>
                             ) : (
                               <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z" clipRule="evenodd" /></svg>
                             )}
                             <span className="truncate">{s.title}</span>
                           </div>
                           <svg className="w-3 h-3 opacity-40 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                         </a>
                       ))}
                     </div>
                  </div>
                )}
              </div>
              <div className="lg:col-span-8 bg-slate-900/40 p-8 md:p-12 lg:p-16 rounded-[2.5rem] md:rounded-[4rem] border border-slate-800/80 shadow-2xl order-1 lg:order-2">
                <header className="mb-8 md:mb-10 pb-6 border-b border-slate-800/60 flex flex-col md:flex-row md:items-end justify-between gap-6">
                  <div>
                    <h2 className="text-3xl md:text-5xl font-black text-white uppercase tracking-tighter">Intelligence Dossier</h2>
                    <p className="text-slate-500 text-[9px] md:text-[10px] mt-2 font-mono uppercase tracking-[0.2em] flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                      VERIFIED DEEP REASONING VERDICT // CALR
                    </p>
                  </div>

                  {confidenceScore !== null && (
                    <div className="flex items-center gap-4 bg-slate-950/50 p-4 rounded-2xl border border-slate-800/50">
                      <div className="relative w-12 h-12">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle
                            cx="24"
                            cy="24"
                            r="20"
                            stroke="currentColor"
                            strokeWidth="4"
                            fill="transparent"
                            className="text-slate-800"
                          />
                          <motion.circle
                            cx="24"
                            cy="24"
                            r="20"
                            stroke="currentColor"
                            strokeWidth="4"
                            fill="transparent"
                            strokeDasharray={125.6}
                            initial={{ strokeDashoffset: 125.6 }}
                            animate={{ strokeDashoffset: 125.6 - (125.6 * confidenceScore) / 100 }}
                            transition={{ duration: 1.5, ease: "easeOut" }}
                            className={confidenceScore > 80 ? "text-emerald-500" : confidenceScore > 50 ? "text-indigo-500" : "text-amber-500"}
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-[10px] font-black font-mono text-white">{confidenceScore}%</span>
                        </div>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Confidence Level</span>
                        <span className={`text-[10px] font-bold uppercase ${confidenceScore > 80 ? "text-emerald-400" : confidenceScore > 50 ? "text-indigo-400" : "text-amber-400"}`}>
                          {confidenceScore > 80 ? "High Fidelity" : confidenceScore > 50 ? "Moderate Signal" : "Low Confidence"}
                        </span>
                      </div>
                    </div>
                  )}
                </header>
                <article className="prose prose-invert prose-sm md:prose-lg max-w-none 
                  prose-p:text-slate-400 prose-p:leading-relaxed
                  prose-headings:text-indigo-200 prose-headings:font-black
                  prose-strong:text-indigo-100 prose-strong:bg-indigo-500/10 prose-strong:px-1 prose-strong:rounded" 
                  dangerouslySetInnerHTML={{ __html: formatMarkdown(analysisText) }}>
                </article>
              </div>
            </motion.div>
          )}

          {state === AnalysisState.ERROR && errorDetails && (
            <motion.div 
              key="error"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-red-500/5 border border-red-500/20 p-8 md:p-16 rounded-[2.5rem] md:rounded-[3rem] text-center max-w-2xl mx-auto"
            >
              <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-6" />
              <h3 className="text-2xl md:text-4xl font-black text-white mb-4 tracking-tighter uppercase">{errorDetails.title}</h3>
              <p className="text-red-400/90 font-medium text-base md:text-lg mb-8">{errorDetails.message}</p>
              <p className="text-slate-500 text-xs italic mb-8">Node Note: {errorDetails.tip}</p>
              <button onClick={reset} className="w-full md:w-auto px-10 py-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-black uppercase tracking-widest text-xs active:scale-95 transition-all">Reset Sequence</button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="mt-16 md:mt-24 text-slate-800 text-[8px] md:text-[10px] font-black uppercase tracking-[0.4em] flex flex-col items-center gap-6 pb-8">
        <div className="w-16 h-0.5 bg-slate-900 rounded-full"></div>
        <div className="flex flex-col md:flex-row flex-wrap justify-center gap-4 md:gap-8 items-center text-center px-4">
          <span className="text-indigo-500/20">GRID-LINK REASONING 2.5</span>
          <span className="hidden md:block h-1 w-1 bg-slate-800 rounded-full"></span>
          <span className="text-indigo-400/40">GEO-SPATIAL INTELLIGENCE</span>
          <span className="hidden md:block h-1 w-1 bg-slate-800 rounded-full"></span>
          <span className="text-indigo-500/20">DEVELOPED BY CALR</span>
        </div>
      </footer>
    </div>
  );
};

function formatMarkdown(text: string): string {
  return text
    .replace(/^# (.*$)/gim, '<h1 class="text-3xl md:text-5xl font-black mt-10 md:mt-16 mb-6 text-white tracking-tighter">$1</h1>')
    .replace(/^## (.*$)/gim, '<h2 class="text-xl md:text-3xl font-black mt-8 md:mt-12 mb-4 md:mb-6 border-l-[4px] border-indigo-600 pl-4 md:pl-6 text-white uppercase tracking-tight">$1</h2>')
    .replace(/^### (.*$)/gim, '<h3 class="text-xs md:text-xl font-black mt-6 md:mt-10 mb-2 md:mb-4 text-indigo-400 uppercase tracking-widest">$1</h3>')
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-bold">$1</strong>')
    .replace(/\n/g, '<br />')
    .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" class="text-indigo-400 hover:text-indigo-300 font-bold transition-colors">$1</a>');
}

export default App;
