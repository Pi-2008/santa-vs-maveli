import { Home, RotateCcw, Trophy } from 'lucide-react';
import type { MatchHudSnapshot } from '../game/types';

interface MatchResultsProps {
  hud: MatchHudSnapshot;
  onRematch: () => void;
  onMenu: () => void;
}

const CONFETTI_COLORS = ['#ef4444', '#facc15', '#38bdf8', '#22c55e', '#f97316', '#f8fafc'];

export function MatchResults({ hud, onRematch, onMenu }: MatchResultsProps) {
  const isDraw = hud.winner === 'draw';
  const playerWon = hud.winner === hud.humanTeam;
  const winnerLabel = isDraw
    ? 'Match Draw'
    : hud.winner === 'santa'
      ? 'Santa Claus Wins'
      : 'King Maveli Wins';

  const confettiPieces = Array.from({ length: 24 }, (_, idx) => ({
    left: `${(idx / 24) * 100}%`,
    color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
    delay: `${(idx * 0.14) % 1.8}s`,
    dur: `${2.8 + (idx % 5) * 0.35}s`,
    drift: `${((idx % 2 === 0 ? 1 : -1) * (14 + (idx % 4) * 10))}px`,
  }));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-hidden bg-[#08101d]/84 p-5">
      {/* Celebratory confetti stream on victory */}
      {playerWon && !isDraw && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          {confettiPieces.map((c, idx) => (
            <span
              key={idx}
              className="anim-confetti absolute top-0 h-3 w-2 rounded-sm"
              style={{
                left: c.left,
                backgroundColor: c.color,
                animationDelay: c.delay,
                ['--dur' as string]: c.dur,
                ['--drift' as string]: c.drift,
              }}
            />
          ))}
        </div>
      )}

      <div
        className={`anim-pop relative z-10 w-full max-w-lg rounded-2xl border p-7 text-center text-white shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${
          isDraw
            ? 'border-white/20 bg-[#0f1b2f]'
            : playerWon
              ? 'border-yellow-300/45 bg-[#112036]'
              : 'border-red-400/35 bg-[#1c1220]'
        }`}
      >
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
            isDraw ? 'bg-white/10' : playerWon ? 'bg-yellow-300/18' : 'bg-red-400/15'
          }`}
        >
          <Trophy
            className={`h-8 w-8 ${
              isDraw ? 'text-slate-200' : playerWon ? 'text-yellow-300' : 'text-red-300'
            }`}
          />
        </div>

        <h2 className="font-display mt-4 text-3xl md:text-4xl font-extrabold tracking-tight">
          {winnerLabel}
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          {isDraw
            ? 'Both territories finished evenly matched.'
            : playerWon
              ? 'Victory! You outplayed the rival territory.'
              : 'Defeat. Ready for another round?'}
        </p>

        {/* Score Summary */}
        <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-white/10 bg-[#0a1322] p-5">
          <div className="text-center">
            <p className="text-xs font-bold text-sky-300">
              Santa Claus{hud.humanTeam === 'santa' ? ' (You)' : ''}
            </p>
            <p className="font-mono-num mt-1 text-4xl font-extrabold text-red-400">
              {hud.santaScore}
            </p>
            <p className="mt-2 text-xs text-slate-300">
              {hud.stats.santaEliminations} hits · {hud.stats.santaSteals} steals
            </p>
          </div>
          <div className="border-l border-white/10 text-center">
            <p className="text-xs font-bold text-yellow-200">
              King Maveli{hud.humanTeam === 'maveli' ? ' (You)' : ''}
            </p>
            <p className="font-mono-num mt-1 text-4xl font-extrabold text-yellow-300">
              {hud.maveliScore}
            </p>
            <p className="mt-2 text-xs text-slate-300">
              {hud.stats.maveliEliminations} hits · {hud.stats.maveliSteals} steals
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onRematch}
            className="font-display inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-7 py-2.5 text-base font-extrabold text-slate-950 transition-transform hover:scale-[1.03] active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Rematch
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 cursor-pointer whitespace-nowrap"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
