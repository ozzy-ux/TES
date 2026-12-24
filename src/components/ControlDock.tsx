import {
  ChevronDown,
  ChevronUp,
  Eye,
  GitFork,
  Grid,
  Map as MapIcon,
  Pause,
  Play,
  Trees,
} from 'lucide-react';
import { LANDMARKS, TRACK_LENGTH_M, type TrackSample } from '../track/trackMath';
import type { CameraMode, TreeMode } from './TrackViewport';

interface ControlDockProps {
  cameraMode: CameraMode;
  onCameraModeChange: (mode: CameraMode) => void;
  treeMode: TreeMode;
  onTreeModeToggle: () => void;
  showGuides: boolean;
  onShowGuidesToggle: () => void;
  wireframe: boolean;
  onWireframeToggle: () => void;
  playing: boolean;
  onPlayingToggle: () => void;
  telemetry: TrackSample;
  onScrub: (distanceM: number) => void;
  onJumpLandmark: (distanceM: number) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraMode; label: string }> = [
  { id: 'orbit', label: 'نمای آزاد' },
  { id: 'driver', label: 'دید راننده' },
  { id: 'chase', label: 'دنبال ماشین' },
  { id: 'top', label: 'بالای سر' },
];

export function ControlDock({
  cameraMode,
  onCameraModeChange,
  treeMode,
  onTreeModeToggle,
  showGuides,
  onShowGuidesToggle,
  wireframe,
  onWireframeToggle,
  playing,
  onPlayingToggle,
  telemetry,
  onScrub,
  onJumpLandmark,
  collapsed,
  onToggleCollapse,
}: ControlDockProps) {
  const sectorColor =
    telemetry.sector === 1
      ? 'text-amber-400'
      : telemetry.sector === 2
        ? 'text-sky-400'
        : 'text-emerald-400';

  return (
    <div
      className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(940px,94vw)] flex flex-col items-center pointer-events-none"
      dir="rtl"
    >
      {/* Collapse / Expand toggle button pinned cleanly to top edge of dock */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'نمایش کنترل‌ها' : 'بستن کنترل‌ها'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-md text-xs font-medium bg-[#0b101c]/90 text-slate-200 border border-white/12 hover:bg-[#151e33] transition-colors cursor-pointer whitespace-nowrap"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? 'نمایش کنترل‌ها' : 'بستن کنترل‌ها'}</span>
      </button>

      {/* Main unified bottom dock (solid rgba — zero backdrop-filter over WebGL) */}
      <div
        className={`pointer-events-auto w-full rounded-xl bg-[#0b101c]/92 border border-white/12 shadow-2xl transition-all duration-200 ${
          collapsed ? 'opacity-0 translate-y-6 pointer-events-none h-0 overflow-hidden p-0 border-0' : 'opacity-100 translate-y-0 p-3 sm:p-3.5'
        }`}
      >
        {/* Row 1: Play/Pause + Track Distance Scrubber + Clean unboxed telemetry */}
        <div className="flex flex-wrap items-center gap-3 pb-2.5 border-b border-white/10">
          <button
            type="button"
            onClick={onPlayingToggle}
            aria-label={playing ? 'توقف حرکت' : 'پخش حرکت'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer shrink-0"
          >
            {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>

          <div className="flex-1 min-w-[160px] flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-100 truncate">
                <span className={sectorColor}>سکتور {telemetry.sector}</span>
                <span className="mx-1.5 text-slate-500">·</span>
                <span>{telemetry.sectionName}</span>
              </span>
              <span
                className="font-mono tabular-nums text-slate-300 shrink-0"
                dir="ltr"
                data-testid="telemetry-distance"
              >
                {Math.round(telemetry.distanceM)} m / 4000 m
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.round(TRACK_LENGTH_M)}
              step={5}
              value={Math.round(telemetry.distanceM)}
              onChange={(e) => onScrub(Number(e.target.value))}
              aria-label="موقعیت روی مسیر پیست"
              className="track-scrubber w-full"
            />
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs text-slate-300 shrink-0 pr-2 border-r border-white/10" dir="ltr">
            <div className="text-center">
              <div className="text-[10px] text-slate-400">ارتفاع</div>
              <div className="font-mono tabular-nums text-slate-100">+{Math.round(telemetry.position.y)}m</div>
            </div>
            <div className="text-center">
              <div className="text-[10px] text-slate-400">عرض</div>
              <div className="font-mono tabular-nums text-slate-100">{telemetry.widthM.toFixed(1)}m</div>
            </div>
            <div className="text-center">
              <div className="text-[10px] text-slate-400">شیب عرضی</div>
              <div className="font-mono tabular-nums text-slate-100">{telemetry.bankDeg.toFixed(1)}°</div>
            </div>
          </div>
        </div>

        {/* Row 2: Camera Modes + Layer Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
          {/* Camera Mode Segmented Selector */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/5 border border-white/8 overflow-x-auto">
            {CAMERA_OPTIONS.map((opt) => {
              const active = cameraMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onCameraModeChange(opt.id)}
                  aria-pressed={active}
                  className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {opt.id === 'top' && <MapIcon className="w-3.5 h-3.5" />}
                  {opt.id === 'driver' && <Eye className="w-3.5 h-3.5" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Toggles: Tree 3D vs X-Tree, Sector Guides, Wireframe */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={onTreeModeToggle}
              aria-pressed={treeMode === 'xtree'}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                treeMode === 'xtree'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Trees className="w-3.5 h-3.5" />
              <span>{treeMode === 'xtree' ? 'درخت: ضربدری (X-Tree)' : 'درخت: سه‌بعدی'}</span>
            </button>

            <button
              type="button"
              onClick={onShowGuidesToggle}
              aria-pressed={showGuides}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                showGuides
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>راهنمای سکتور</span>
            </button>

            <button
              type="button"
              onClick={onWireframeToggle}
              aria-pressed={wireframe}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                wireframe
                  ? 'bg-slate-200 text-slate-950 border-white'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>شبکه</span>
            </button>
          </div>
        </div>

        {/* Row 3: Landmark Quick Jumps */}
        <div className="flex items-center gap-1.5 pt-2 overflow-x-auto">
          <span className="text-[11px] text-slate-400 shrink-0 pl-1">پرش به نقطه:</span>
          {LANDMARKS.map((lm) => (
            <button
              key={lm.id}
              type="button"
              onClick={() => onJumpLandmark(lm.distanceM)}
              className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-white/5 hover:bg-white/14 text-slate-200 border border-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lm.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
