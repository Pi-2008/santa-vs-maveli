import { Package, Play, Volume2, VolumeX } from 'lucide-react';

interface MainMenuProps {
  muted: boolean;
  onToggleMute: () => void;
  onPlay: () => void;
  onOpenPrepKit: () => void;
}

const ARENA_ART = './src/assets/images/arena_key_art_1797995064601.jpg';

export function MainMenu({ muted, onToggleMute, onPlay, onOpenPrepKit }: MainMenuProps) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1626]">
      {/* Full-bleed split arena backdrop */}
      <img
        src={ARENA_ART}
        alt="Snowy Christmas village facing a sunny Kerala festival garden"
        referrerPolicy="no-referrer"
        className="anim-slow-drift absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#09111f]/90 via-[#09111f]/42 to-[#09111f]/45" />

      {/* Top minimal utility */}
      <div className="relative z-10 flex items-center justify-end gap-2 p-5 md:p-7">
        <button
          type="button"
          onClick={onOpenPrepKit}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0d1729]/80 px-3.5 text-xs font-semibold text-slate-100 border border-white/15 transition-colors hover:bg-[#162542] cursor-pointer whitespace-nowrap"
        >
          <Package className="h-4 w-4 text-yellow-300" />
          Unity Prep Kit
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#0d1729]/80 text-white border border-white/15 transition-colors hover:bg-[#162542] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 cursor-pointer"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Centered hero lockup */}
      <div className="relative z-10 flex h-[calc(100%-96px)] flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display anim-pop text-[clamp(3.2rem,8.5vw,6.8rem)] font-extrabold leading-[0.95] tracking-tight drop-shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
          <span className="text-[#ef4444]">SANTA</span>
          <span className="mx-3 inline-block text-[0.58em] font-bold text-white/90 align-middle">
            vs
          </span>
          <span className="text-[#facc15]">MAVELI</span>
        </h1>

        <p className="mt-5 max-w-xl text-base md:text-lg font-medium text-slate-100/92 drop-shadow">
          Dash across winter snow and Kerala gardens to steal the rival treasure and bring it home.
        </p>

        <div className="mt-9 flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={onPlay}
            className="font-display inline-flex min-h-14 items-center gap-3 rounded-xl bg-white px-10 py-3.5 text-xl font-extrabold tracking-tight text-slate-950 shadow-[0_12px_36px_rgba(0,0,0,0.4)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-5 w-5 fill-slate-950" />
            Play
          </button>
          <span className="text-xs font-medium tracking-wide text-slate-200/80">
            3D Capture the Item · Browser Edition
          </span>
        </div>
      </div>
    </div>
  );
}
