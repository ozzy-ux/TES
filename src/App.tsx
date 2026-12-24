import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import {
  TrackViewport,
  type CameraMode,
  type CameraTargetRequest,
  type TreeMode,
} from './components/TrackViewport';
import { sampleTrackAtDistance, type TrackSample } from './track/trackMath';

export default function App() {
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [treeMode, setTreeMode] = useState<TreeMode>('3d');
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [playing, setPlaying] = useState<boolean>(false);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [jumpRequest, setJumpRequest] = useState<CameraTargetRequest | null>(null);
  const [scrubVersion, setScrubVersion] = useState<number>(0);
  const [telemetry, setTelemetry] = useState<TrackSample>(() => sampleTrackAtDistance(80));

  const distanceRef = useRef<number>(80);
  const jumpIdRef = useRef<number>(0);

  // Respect ?autostart=1 if passed (skips straight to moving driver view)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setPlaying(true);
    }
  }, []);

  // Keyboard shortcuts: Space = Play/Pause, 1-4 = Camera Modes, T = X-Tree Toggle, H = Hide/Show Dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === '1') {
        setCameraMode('orbit');
      } else if (e.key === '2') {
        setCameraMode('driver');
      } else if (e.key === '3') {
        setCameraMode('chase');
      } else if (e.key === '4') {
        setCameraMode('top');
      } else if (e.key === 't' || e.key === 'T') {
        setTreeMode((m) => (m === '3d' ? 'xtree' : '3d'));
      } else if (e.key === 'h' || e.key === 'H') {
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Expose lightweight debug/verification state attributes on body
  useEffect(() => {
    document.body.dataset.cameraMode = cameraMode;
    document.body.dataset.treeMode = treeMode;
    document.body.dataset.playing = String(playing);
  }, [cameraMode, treeMode, playing]);

  const handleScrub = useCallback((d: number) => {
    distanceRef.current = d;
    setScrubVersion((v) => v + 1);
    setTelemetry(sampleTrackAtDistance(d));
  }, []);

  const handleJumpLandmark = useCallback((d: number) => {
    jumpIdRef.current += 1;
    setJumpRequest({ id: jumpIdRef.current, distanceM: d });
  }, []);

  const handleUserOrbit = useCallback(() => {
    // No-op hook reserved for manual orbit feedback
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b101c]" dir="rtl">
      {/* Unobstructed Full-Viewport 3D Blockout Canvas */}
      <TrackViewport
        cameraMode={cameraMode}
        treeMode={treeMode}
        showGuides={showGuides}
        wireframe={wireframe}
        playing={playing}
        speedMps={48}
        distanceRef={distanceRef}
        scrubVersion={scrubVersion}
        jumpRequest={jumpRequest}
        onTelemetry={setTelemetry}
        onUserOrbit={handleUserOrbit}
      />

      {/* Minimal Top-Right Title Overlay (clean unboxed metadata, no pills, no backdrop-filter) */}
      <header className="fixed top-4 right-4 sm:top-5 sm:right-6 z-20 pointer-events-none">
        <div className="bg-[#0b101c]/78 border border-white/10 rounded-lg px-3.5 py-2">
          <h1 className="text-base sm:text-lg font-bold text-slate-100 leading-tight whitespace-nowrap">
            تاجِ سد — بلاک‌اوت پیست
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 whitespace-nowrap">
            ۴٬۰۰۰ متر · ۳ دور · اختلاف ارتفاع ۷۸ متر
          </p>
        </div>
      </header>

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        cameraMode={cameraMode}
        onCameraModeChange={setCameraMode}
        treeMode={treeMode}
        onTreeModeToggle={() => setTreeMode((m) => (m === '3d' ? 'xtree' : '3d'))}
        showGuides={showGuides}
        onShowGuidesToggle={() => setShowGuides((g) => !g)}
        wireframe={wireframe}
        onWireframeToggle={() => setWireframe((w) => !w)}
        playing={playing}
        onPlayingToggle={() => setPlaying((p) => !p)}
        telemetry={telemetry}
        onScrub={handleScrub}
        onJumpLandmark={handleJumpLandmark}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />
    </main>
  );
}
