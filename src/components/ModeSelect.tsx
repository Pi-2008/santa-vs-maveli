import { useState } from 'react';
import { ArrowLeft, Bot, Check, Play, Trophy } from 'lucide-react';
import gameConfig from '../config/gameConfig.json';
import { soundEngine } from '../game/audio/soundEngine';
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
  const [modeSelected, setModeSelected] = useState(false);
  const [opponentSelected, setOpponentSelected] = useState(true);

  const isSanta = selectedTeam === 'santa';
  const opponentName = isSanta ? 'King Maveli' : 'Santa Claus';
  const difficulties: AiDifficulty[] = ['casual', 'competitive', 'champion'];
  const accentRing = isSanta ? 'border-sky-300 ring-2 ring-sky-300/60' : 'border-yellow-300 ring-2 ring-yellow-300/60';
  const accentText = isSanta ? 'text-sky-300' : 'text-yellow-300';

  const handleSelectMode = () => {
    soundEngine.playUiSelect();
    setModeSelected(true);
  };

  const handleSelectOpponent = () => {
    soundEngine.playUiSelect();
    setOpponentSelected(true);
  };

  const canStart = modeSelected && opponentSelected;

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
          {/* Selectable Main Heading */}
          <div className="text-center">
            <button
              type="button"
              onClick={handleSelectMode}
              aria-pressed={modeSelected}
              className={`group inline-flex w-full sm:w-auto flex-col items-center rounded-2xl border px-6 py-3 md:px-8 md:py-3.5 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 ${
                isSanta ? 'focus-visible:outline-sky-300' : 'focus-visible:outline-yellow-300'
              } ${
                modeSelected
                  ? `${accentRing} bg-[#101c31]/92`
                  : 'border-white/25 bg-[#101c31]/72 hover:border-white/45 hover:bg-[#101c31]/90'
              }`}
            >
              <span className="font-display flex items-center justify-center gap-2 text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-balance">
                3D Capture the Item
                {modeSelected && <Check className={`h-6 w-6 md:h-8 md:w-8 shrink-0 ${accentText}`} />}
              </span>
              <span className="mt-1 text-xs font-medium text-slate-200">
                {modeSelected ? 'Mode selected — press Start Match below' : 'Tap here to select this mode'}
              </span>
            </button>
            <p className="mt-2 text-xs sm:text-sm text-slate-300">
              First to {gameConfig.match.targetScore} deposited treasures or highest score when time expires.
            </p>
          </div>

          {/* Mode & Opponent Summary */}
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleSelectMode}
              aria-pressed={modeSelected}
              className={`rounded-xl border p-3.5 md:p-4 text-left transition-all duration-150 cursor-pointer ${
                modeSelected
                  ? `${accentRing} bg-[#101c31]/95`
                  : 'border-white/15 bg-[#101c31]/80 hover:border-white/35 hover:bg-[#13223b]/90'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                <span className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-yellow-300" />
                  Game Mode
                </span>
                {modeSelected && <Check className={`h-4 w-4 ${accentText}`} />}
              </div>
              <p className="font-display mt-1.5 text-lg font-bold leading-snug">
                3D Capture the Item
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                One hit eliminates and returns stolen items immediately to their locker. Items never drop.
              </p>
            </button>

            <button
              type="button"
              onClick={handleSelectOpponent}
              aria-pressed={opponentSelected}
              className={`rounded-xl border p-3.5 md:p-4 text-left transition-all duration-150 cursor-pointer ${
                opponentSelected
                  ? `${accentRing} bg-[#101c31]/95`
                  : 'border-white/15 bg-[#101c31]/80 hover:border-white/35 hover:bg-[#13223b]/90'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                <span className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-sky-300" />
                  Opponent
                </span>
                {opponentSelected && <Check className={`h-4 w-4 ${accentText}`} />}
              </div>
              <p className="font-display mt-1.5 text-lg font-bold leading-snug">
                Play Against Computer
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Facing {opponentName} with the same rules, speed, ammo capacity, and locker interactions.
              </p>
            </button>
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
          disabled={!canStart}
          onClick={onStartMatch}
          className={`font-display inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2.5 rounded-xl px-8 py-2.5 text-lg font-extrabold tracking-tight shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-all whitespace-nowrap ${
            canStart
              ? isSanta
                ? 'bg-sky-300 text-slate-950 hover:scale-[1.02] hover:bg-sky-200 active:scale-[0.98] cursor-pointer'
                : 'bg-yellow-300 text-slate-950 hover:scale-[1.02] hover:bg-yellow-200 active:scale-[0.98] cursor-pointer'
              : 'border border-white/25 bg-white/15 text-slate-200/80 cursor-not-allowed'
          }`}
        >
          <Play className={`h-5 w-5 ${canStart ? 'fill-slate-950' : 'fill-slate-200/80'}`} />
          {canStart ? 'Start Match' : 'Select Mode to Start'}
        </button>
        <p className="text-center text-[11px] text-slate-400">
          WASD move · Drag to look · Space/Click throw · E collect · F steal or deposit
        </p>
      </div>
    </div>
  );
}
