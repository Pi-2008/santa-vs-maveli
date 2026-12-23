import { ArrowLeft, BookOpen, Play } from 'lucide-react';
import gameConfig from '../config/gameConfig.json';
import type { AiDifficulty, TeamId } from '../game/types';

interface ModeSelectProps {
  selectedTeam: TeamId;
  difficulty: AiDifficulty;
  onChangeDifficulty: (diff: AiDifficulty) => void;
  onBack: () => void;
  onStartMatch: () => void;
}

const ARENA_ART = './src/assets/images/arena_key_art_1797995064601.jpg';

export function ModeSelect({
  selectedTeam,
  difficulty,
  onChangeDifficulty,
  onBack,
  onStartMatch,
}: ModeSelectProps) {
  const isSanta = selectedTeam === 'santa';
  const opponentName = isSanta ? 'King Maveli' : 'Santa Claus';
  const difficulties: AiDifficulty[] = ['casual', 'competitive', 'champion'];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0c1626] text-white">
      <img
        src={ARENA_ART}
        alt="Santa vs Maveli 3D arena"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a1322]/90 via-[#0a1322]/78 to-[#0a1322]/95" />

      {/* Top Bar (always visible) */}
      <div className="relative z-10 flex shrink-0 items-center justify-between px-4 py-3 md:px-7 md:py-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#0d1729]/90 px-3.5 py-2 text-sm font-semibold text-white border border-white/15 hover:bg-[#172846] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <span className="text-xs md:text-sm font-semibold text-slate-200">
          Match Setup
        </span>
      </div>

      {/* Scrollable Middle Area (never clips buttons) */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 py-2 md:px-6">
        <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center gap-4 md:gap-5 py-1">
          {/* How to Play Guide */}
          <div className="rounded-2xl border border-white/15 bg-[#101c31]/85 p-4 md:p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <BookOpen className="h-4 w-4 text-yellow-300" />
              <span>How to Play</span>
            </div>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-200">
              Face <span className="font-semibold text-white">{opponentName}</span> in 3D Capture the Item. First to{' '}
              <span className="font-semibold text-white">{gameConfig.match.targetScore}</span> deposited treasures—or
              highest score when time expires—wins. One hit eliminates and returns stolen items to their locker.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-300 sm:grid-cols-3">
              <div className="rounded-lg bg-[#0b1322]/90 px-2.5 py-2 border border-white/10">
                <span className="font-bold text-white">WASD</span> · Move
              </div>
              <div className="rounded-lg bg-[#0b1322]/90 px-2.5 py-2 border border-white/10">
                <span className="font-bold text-white">Mouse / Drag</span> · Look
              </div>
              <div className="rounded-lg bg-[#0b1322]/90 px-2.5 py-2 border border-white/10">
                <span className="font-bold text-white">Left Click</span> · Fire
              </div>
              <div className="rounded-lg bg-[#0b1322]/90 px-2.5 py-2 border border-white/10">
                <span className="font-bold text-white">Space</span> · Jump
              </div>
              <div className="rounded-lg bg-[#0b1322]/90 px-2.5 py-2 border border-white/10">
                <span className="font-bold text-white">Double-W</span> · Sprint
              </div>
              <div className="rounded-lg bg-[#0b1322]/90 px-2.5 py-2 border border-white/10">
                <span className="font-bold text-white">E</span> · Collect ammo
              </div>
              <div className="rounded-lg bg-[#0b1322]/90 px-2.5 py-2 border border-white/10 col-span-2 sm:col-span-2">
                <span className="font-bold text-white">F</span> · Steal from enemy locker / Deposit in yours
              </div>
            </div>
          </div>

          {/* Difficulty Selector */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-300">
              Computer Difficulty
            </p>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#0b1322] p-1 border border-white/10">
              {difficulties.map((key) => {
                const cfg = gameConfig.ai[key];
                const active = difficulty === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onChangeDifficulty(key)}
                    className={`min-h-10 rounded-lg px-2 py-1.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? isSanta
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-yellow-400 text-slate-950'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-center text-xs text-slate-300">
              {gameConfig.ai[difficulty].description}
            </p>
          </div>
        </div>
      </div>

      {/* Pinned Bottom Start Bar (ALWAYS visible on every viewport height) */}
      <div className="relative z-10 flex shrink-0 flex-col items-center gap-2 border-t border-white/10 bg-[#091220]/95 px-4 py-3.5 md:py-4">
        <button
          type="button"
          onClick={onStartMatch}
          className={`font-display inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2.5 rounded-xl px-8 py-2.5 text-lg font-extrabold tracking-tight shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-all whitespace-nowrap cursor-pointer ${
            isSanta
              ? 'bg-sky-300 text-slate-950 hover:scale-[1.02] hover:bg-sky-200 active:scale-[0.98]'
              : 'bg-yellow-300 text-slate-950 hover:scale-[1.02] hover:bg-yellow-200 active:scale-[0.98]'
          }`}
        >
          <Play className="h-5 w-5 fill-slate-950" />
          Start Match
        </button>
        <p className="text-center text-[11px] text-slate-400">
          WASD move · Double-W sprint · Space jump · Drag to look · Left Click fire · E collect · F steal or deposit
        </p>
      </div>
    </div>
  );
}
