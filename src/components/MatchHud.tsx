import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  Eye,
  Gift,
  Home,
  Package,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CameraPreset, SceneFeedback } from '../game/rendering/sceneManager';
import type { MatchHudSnapshot } from '../game/types';

interface MatchHudProps {
  hud: MatchHudSnapshot;
  feedback: SceneFeedback;
  muted: boolean;
  paused: boolean;
  cameraPreset: CameraPreset;
  onToggleFirstPerson: () => void;
  onCycleCameraAngle: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onResetCamera: () => void;
  onExitMenu: () => void;
  onJoystickMove: (x: number, y: number) => void;
  onJoystickAim: (x: number, y: number) => void;
  onCollect: () => void;
  onThrow: () => void;
  onInteract: () => void;
}

interface VirtualJoystickProps {
  label: string;
  accentClass: string;
  onChange: (x: number, y: number) => void;
}

function VirtualJoystick({ label, accentClass, onChange }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const maxRadius = 34;

  const update = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onChange(dx / maxRadius, dy / maxRadius);
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        ref={baseRef}
        data-ui-control="true"
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerIdRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore if unsupported
          }
          update(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          update(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          reset();
        }}
        onPointerCancel={reset}
        onLostPointerCapture={reset}
        className="pointer-events-auto relative flex h-22 w-22 sm:h-26 sm:w-26 touch-none items-center justify-center rounded-full border-2 border-white/30 bg-[#0b1322]/70 shadow-lg cursor-grab active:cursor-grabbing"
      >
        <div
          className={`h-10 w-10 sm:h-11 sm:w-11 rounded-full border-2 border-white/85 shadow-md transition-transform duration-75 ${accentClass}`}
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>
      <span className="text-[10px] font-semibold tracking-wide text-slate-100/90 drop-shadow">
        {label}
      </span>
    </div>
  );
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

const CAMERA_LABELS: Record<CameraPreset, string> = {
  'first-person': '1st',
  chase: 'Chase',
  action: 'Action',
  overhead: 'Top',
};

export function MatchHud({
  hud,
  feedback,
  muted,
  paused,
  cameraPreset,
  onToggleFirstPerson,
  onCycleCameraAngle,
  onTogglePause,
  onToggleMute,
  onResetCamera,
  onExitMenu,
  onJoystickMove,
  onJoystickAim,
  onCollect,
  onThrow,
  onInteract,
}: MatchHudProps) {
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      const hasTouch =
        window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortraitMobile(hasTouch && portrait && window.innerWidth < 768);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const handleLockLandscape = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orient?.lock) {
        await orient.lock('landscape');
      }
    } catch {
      // Browser declined programmatic lock — user can rotate device manually
    }
    setPortraitDismissed(true);
  };

  const isHumanSanta = hud.humanTeam === 'santa';
  const isFps = cameraPreset === 'first-person';
  const ammoSlots = Array.from({ length: hud.humanMaxAmmo });

  // Clean unboxed zone indicator derived smoothly from weatherBlend
  const zoneLabel =
    feedback.weatherBlend < 0.34
      ? 'Winter Zone'
      : feedback.weatherBlend > 0.66
        ? 'Kerala Zone'
        : 'Center';

  // Subtle environmental edge tint (frost blue in winter, golden amber in summer — zero occlusion!)
  const winterTint = (1 - feedback.weatherBlend) * 0.22;
  const summerTint = feedback.weatherBlend * 0.19;

  // Dynamic feedback flash tint
  const flashColor =
    feedback.screenFlash === 'hit'
      ? `rgba(239, 68, 68, ${feedback.screenFlashStrength * 0.38})`
      : feedback.screenFlash === 'score'
        ? `rgba(250, 204, 21, ${feedback.screenFlashStrength * 0.3})`
        : feedback.screenFlash === 'steal'
          ? `rgba(251, 146, 60, ${feedback.screenFlashStrength * 0.24})`
          : feedback.screenFlash === 'collect'
            ? `rgba(56, 189, 248, ${feedback.screenFlashStrength * 0.2})`
            : 'transparent';

  // Reticle spread reacts smoothly to throwing recoil
  const retSpread = 7 + feedback.recoilBloom * 9 + (feedback.targetLocked ? 2 : 0);
  const retColor = feedback.targetLocked
    ? '#fb923c'
    : hud.humanAmmo === 0
      ? 'rgba(248, 250, 252, 0.5)'
      : isHumanSanta
        ? '#7dd3fc'
        : '#fde047';

  return (
    <>
      {/* Subtle Weather Edge Vignette + Impact / Score Feedback Flash (zero backdrop-filter!) */}
      <div
        className="pointer-events-none fixed inset-0 z-[5]"
        style={{
          boxShadow: `inset 0 0 92px rgba(125, 211, 252, ${winterTint}), inset 0 0 92px rgba(251, 191, 36, ${summerTint})`,
          backgroundColor: flashColor,
          transition: 'background-color 80ms linear',
        }}
      />

      {/* Friendly Landscape Prompt for Vertical Mobile Phones */}
      {isPortraitMobile && !portraitDismissed && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#08101d]/96 p-6 text-center text-white">
          <RotateCw className="mb-4 h-12 w-12 text-sky-300" />
          <h2 className="font-display text-2xl font-extrabold">Rotate for Horizontal Play</h2>
          <p className="mt-2 max-w-xs text-sm text-slate-300">
            Turn your phone sideways to play comfortably with dual joysticks and shooter controls.
          </p>
          <button
            type="button"
            onClick={handleLockLandscape}
            className="mt-6 font-display inline-flex min-h-12 items-center gap-2 rounded-xl bg-sky-300 px-6 py-2.5 text-base font-extrabold text-slate-950 cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
            Switch to Landscape
          </button>
          <button
            type="button"
            onClick={() => setPortraitDismissed(true)}
            className="mt-3 text-xs font-medium text-slate-400 underline cursor-pointer"
          >
            Continue anyway
          </button>
        </div>
      )}

      {/* First-Person Central Crosshair & Hit Marker */}
      {isFps && !hud.humanEliminated && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative h-14 w-14 flex items-center justify-center">
            {/* Center Dot */}
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: feedback.targetLocked ? '#f97316' : '#ffffff',
                boxShadow: '0 0 6px rgba(0,0,0,0.85)',
              }}
            />
            {/* Top / Bottom / Left / Right Ticks */}
            <span
              className="absolute left-1/2 -translate-x-1/2 h-2.5 w-0.5 rounded-full"
              style={{
                backgroundColor: retColor,
                bottom: `calc(50% + ${retSpread}px)`,
                boxShadow: '0 0 4px rgba(0,0,0,0.8)',
              }}
            />
            <span
              className="absolute left-1/2 -translate-x-1/2 h-2.5 w-0.5 rounded-full"
              style={{
                backgroundColor: retColor,
                top: `calc(50% + ${retSpread}px)`,
                boxShadow: '0 0 4px rgba(0,0,0,0.8)',
              }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 w-2.5 h-0.5 rounded-full"
              style={{
                backgroundColor: retColor,
                right: `calc(50% + ${retSpread}px)`,
                boxShadow: '0 0 4px rgba(0,0,0,0.8)',
              }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 w-2.5 h-0.5 rounded-full"
              style={{
                backgroundColor: retColor,
                left: `calc(50% + ${retSpread}px)`,
                boxShadow: '0 0 4px rgba(0,0,0,0.8)',
              }}
            />

            {/* Hitmarker X Flash when projectile hits opponent */}
            {feedback.hitMarker > 0.05 && (
              <svg
                viewBox="0 0 36 36"
                className="absolute inset-0 h-full w-full"
                style={{
                  opacity: feedback.hitMarker,
                  transform: `scale(${0.85 + feedback.hitMarker * 0.35})`,
                }}
                aria-hidden="true"
              >
                <line x1="6" y1="6" x2="14" y2="14" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="30" y1="6" x2="22" y2="14" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="6" y1="30" x2="14" y2="22" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="30" y1="30" x2="22" y2="22" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            )}

            {/* Quiet Empty-Ammo Hint below reticle */}
            {hud.humanAmmo === 0 && (
              <span className="absolute top-full mt-2 whitespace-nowrap text-[11px] font-bold tracking-wide text-amber-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                Empty · Collect {isHumanSanta ? 'snowballs' : 'bananas'}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-3 md:p-4">
        {/* Top Scoreboard & Clean Utilities */}
        <div className="flex items-start justify-between gap-2">
          {/* Left: Menu + Smooth 1st/3rd Toggle + Angle Cycle */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onExitMenu}
              aria-label="Return to main menu"
              className="pointer-events-auto inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1322]/90 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#162542] cursor-pointer whitespace-nowrap"
            >
              <Home className="h-4 w-4" />
              <span className="hidden md:inline">Menu</span>
            </button>

            <button
              type="button"
              onClick={onToggleFirstPerson}
              aria-label={isFps ? 'Switch to third-person view' : 'Switch to first-person view'}
              title="Toggle 1st / 3rd Person (V)"
              className={`pointer-events-auto inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isFps
                  ? 'border-sky-300/70 bg-sky-400 text-slate-950 hover:bg-sky-300'
                  : 'border-white/15 bg-[#0b1322]/90 text-white hover:bg-[#162542]'
              }`}
            >
              <Eye className="h-4 w-4" />
              <span>{isFps ? '1st View' : '1st Person'}</span>
            </button>

            {!isFps && (
              <button
                type="button"
                onClick={onCycleCameraAngle}
                aria-label="Change camera angle"
                title="Change camera angle"
                className="pointer-events-auto hidden sm:inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1322]/90 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#162542] cursor-pointer whitespace-nowrap"
              >
                <Camera className="h-4 w-4 text-sky-300" />
                <span>{CAMERA_LABELS[cameraPreset]}</span>
              </button>
            )}
          </div>

          {/* Center Scoreboard */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2 sm:gap-4 rounded-xl border border-white/15 bg-[#0b1322]/92 px-2.5 py-1 sm:px-4 sm:py-1.5 shadow-lg">
              {/* Santa Score */}
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <div className="flex flex-col items-end">
                  <span className="text-[10px] font-bold text-sky-300 leading-none">
                    Santa{isHumanSanta ? ' (You)' : ''}
                  </span>
                  <span className="text-[9px] text-slate-300 leading-tight">
                    {hud.santaCarrying ? 'Carrying' : `Box ${hud.santaStock}`}
                  </span>
                </div>
                <span
                  key={`s-${hud.santaScore}`}
                  className="font-mono-num anim-score-pop text-xl sm:text-2xl font-bold leading-none text-red-400"
                >
                  {hud.santaScore}
                </span>
              </div>

              {/* Timer + Zone */}
              <div className="flex flex-col items-center border-x border-white/15 px-2 sm:px-3">
                <span className="font-mono-num text-xs sm:text-base font-bold leading-none text-white">
                  {formatTime(hud.timeRemaining)}
                </span>
                <span className="mt-0.5 text-[9px] text-slate-300 leading-none whitespace-nowrap">
                  {zoneLabel} · {hud.targetScore}
                </span>
              </div>

              {/* Maveli Score */}
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <span
                  key={`m-${hud.maveliScore}`}
                  className="font-mono-num anim-score-pop text-xl sm:text-2xl font-bold leading-none text-yellow-300"
                >
                  {hud.maveliScore}
                </span>
                <div className="flex flex-col items-start">
                  <span className="text-[10px] font-bold text-yellow-200 leading-none">
                    Maveli{!isHumanSanta ? ' (You)' : ''}
                  </span>
                  <span className="text-[9px] text-slate-300 leading-tight">
                    {hud.maveliCarrying ? 'Carrying' : `Box ${hud.maveliStock}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Event Banner */}
            {hud.banner && (
              <div
                key={hud.banner.id}
                className={`anim-pop rounded-lg border px-3 py-0.5 text-center shadow-md ${
                  hud.banner.tone === 'santa'
                    ? 'border-sky-300/40 bg-[#0d2238]/92 text-sky-100'
                    : hud.banner.tone === 'maveli'
                      ? 'border-yellow-300/40 bg-[#23220a]/92 text-yellow-100'
                      : 'border-white/20 bg-[#0b1322]/90 text-white'
                }`}
              >
                <span className="font-display text-xs font-bold">{hud.banner.title}</span>
                <span className="mx-1.5 text-white/40">·</span>
                <span className="text-[11px] text-slate-200">{hud.banner.subtitle}</span>
              </div>
            )}
          </div>

          {/* Right: Pause + Reset + Audio */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={paused ? 'Resume match' : 'Pause match'}
              title="Pause (P)"
              className="pointer-events-auto inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b1322]/90 text-white transition-colors hover:bg-[#162542] cursor-pointer"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              aria-label="Reset camera"
              title="Reset camera"
              className="pointer-events-auto hidden sm:inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b1322]/90 text-white transition-colors hover:bg-[#162542] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b1322]/90 text-white transition-colors hover:bg-[#162542] cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Respawn notice */}
        {hud.humanEliminated && (
          <div className="mx-auto rounded-xl border border-red-400/50 bg-[#1a0d12]/92 px-5 py-2.5 text-center shadow-xl">
            <p className="font-display text-lg font-extrabold text-red-300">Eliminated</p>
            <p className="font-mono-num text-xs text-slate-200">
              Respawning at center in {Math.max(0.1, hud.humanRespawnTimer).toFixed(1)}s
            </p>
          </div>
        )}

        {/* Bottom Landscape Controls Row (adapts smoothly to FPS shooter layout!) */}
        <div className="flex items-end justify-between gap-2">
          {/* LEFT THUMB: Movement Joystick */}
          <VirtualJoystick
            label="MOVE"
            accentClass={isHumanSanta ? 'bg-sky-400/90' : 'bg-emerald-400/90'}
            onChange={onJoystickMove}
          />

          {/* CENTER: Compact Context Prompt & Ammo Status */}
          <div className="flex flex-col items-center gap-1.5 pb-1">
            {hud.prompt.action && (
              <div className="rounded-lg border border-white/25 bg-[#0b1322]/92 px-3 py-1 text-[11px] sm:text-xs font-bold text-white shadow-lg whitespace-nowrap">
                <span className="mr-1 font-mono-num text-[10px] text-sky-300">
                  [{hud.prompt.keyHint}]
                </span>
                {hud.prompt.label}
              </div>
            )}

            <div className="flex items-center gap-2 sm:gap-3 rounded-xl border border-white/15 bg-[#0b1322]/90 px-3 py-1.5 shadow-lg">
              {hud.humanCarrying && (
                <div className="flex items-center gap-1 border-r border-white/15 pr-2 text-[11px] font-bold text-yellow-300 whitespace-nowrap">
                  {isHumanSanta ? <Sparkles className="h-3.5 w-3.5" /> : <Gift className="h-3.5 w-3.5" />}
                  <span>Return HQ</span>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                {isHumanSanta ? (
                  <Snowflake className="h-3.5 w-3.5 text-sky-300" />
                ) : (
                  <span className="text-xs font-bold text-yellow-300">B</span>
                )}
                <div className="flex items-center gap-1">
                  {ammoSlots.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full border transition-colors ${
                        idx < hud.humanAmmo
                          ? isHumanSanta
                            ? 'border-sky-200 bg-sky-300'
                            : 'border-yellow-200 bg-yellow-300'
                          : 'border-white/25 bg-white/10'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono-num ml-0.5 text-xs font-bold text-white">
                  {hud.humanAmmo}/{hud.humanMaxAmmo}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT THUMB: Familiar Shooter FIRE Button in FPS, Dual-Joystick + Throw in 3rd-Person */}
          <div className="flex items-end gap-2 sm:gap-3">
            <div className="flex flex-col items-end gap-1.5 pb-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (hud.canCollect) onCollect();
                  }}
                  disabled={!hud.canCollect}
                  className={`pointer-events-auto flex h-11 min-w-19 items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold shadow-lg transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                    hud.canCollect
                      ? 'border-sky-200 bg-sky-400 text-slate-950'
                      : 'border-white/15 bg-[#0b1322]/85 text-slate-400 cursor-default'
                  }`}
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Collect</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (hud.canInteract) onInteract();
                  }}
                  disabled={!hud.canInteract}
                  className={`pointer-events-auto flex h-11 min-w-19 items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold shadow-lg transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                    hud.canInteract
                      ? 'border-yellow-200 bg-yellow-400 text-slate-950'
                      : 'border-white/15 bg-[#0b1322]/85 text-slate-400 cursor-default'
                  }`}
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>{hud.humanCarrying ? 'Deposit' : 'Steal'}</span>
                </button>
              </div>

              {isFps ? (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (hud.canThrow) onThrow();
                  }}
                  disabled={!hud.canThrow}
                  aria-label="Fire projectile"
                  className={`pointer-events-auto flex h-20 w-20 sm:h-22 sm:w-22 flex-col items-center justify-center rounded-full border-3 shadow-2xl transition-transform active:scale-90 cursor-pointer ${
                    hud.canThrow
                      ? isHumanSanta
                        ? 'border-sky-100 bg-red-600/95 text-white hover:bg-red-500'
                        : 'border-yellow-100 bg-orange-500/95 text-white hover:bg-orange-400'
                      : 'border-white/20 bg-[#0b1322]/85 text-slate-400 cursor-default'
                  }`}
                >
                  <Crosshair className="h-7 w-7" />
                  <span className="mt-0.5 text-[10px] font-extrabold tracking-wide">
                    FIRE · {hud.humanAmmo}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (hud.canThrow) onThrow();
                  }}
                  disabled={!hud.canThrow}
                  className={`pointer-events-auto flex h-12 w-full items-center justify-center gap-1.5 rounded-xl border-2 px-4 text-sm font-extrabold shadow-xl transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                    hud.canThrow
                      ? isHumanSanta
                        ? 'border-sky-200 bg-red-600 text-white hover:bg-red-500'
                        : 'border-yellow-200 bg-orange-500 text-white hover:bg-orange-400'
                      : 'border-white/15 bg-[#0b1322]/88 text-slate-400 cursor-default'
                  }`}
                >
                  <Crosshair className="h-4 w-4" />
                  <span>Throw ({hud.humanAmmo})</span>
                </button>
              )}
            </div>

            {/* RIGHT AIM JOYSTICK (3rd-person only; in FPS mode swipe anywhere on screen to look freely) */}
            {!isFps && (
              <VirtualJoystick
                label="AIM"
                accentClass={isHumanSanta ? 'bg-red-500/90' : 'bg-yellow-400/95'}
                onChange={onJoystickAim}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}
