import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { TeamId } from '../game/types';

interface CharacterSelectProps {
  selectedTeam: TeamId;
  onSelect: (team: TeamId) => void;
  onBack: () => void;
  onContinue: () => void;
}

const SANTA_IMG = './src/assets/images/santa_portrait_1797995065673.jpg';
const MAVELI_IMG = './src/assets/images/maveli_portrait_1797995066919.jpg';

export function CharacterSelect({
  selectedTeam,
  onSelect,
  onBack,
  onContinue,
}: CharacterSelectProps) {
  const isSanta = selectedTeam === 'santa';
  const isMaveli = selectedTeam === 'maveli';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a101d] text-white">
      {/* Split diagonal Smash-Bros-inspired face-off panels */}
      <div className="absolute inset-0 grid grid-cols-1 md:grid-cols-2">
        {/* Santa Panel (Red, White & Icy Blue) */}
        <button
          type="button"
          onClick={() => onSelect('santa')}
          className={`anim-santa-in group relative flex h-full w-full flex-col justify-end overflow-hidden text-left transition-all duration-200 cursor-pointer focus-visible:outline-none ${
            isSanta
              ? 'ring-4 ring-inset ring-sky-300 z-10'
              : 'opacity-72 hover:opacity-95'
          }`}
          style={{
            background:
              'linear-gradient(145deg, #7f1d1d 0%, #dc2626 48%, #0284c7 100%)',
          }}
        >
          <img
            src={SANTA_IMG}
            alt="Santa Claus ready with a frosty snowball"
            referrerPolicy="no-referrer"
            className={`absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 ${
              isSanta ? 'scale-[1.04]' : 'scale-100 group-hover:scale-[1.02]'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#081529]/95 via-[#081529]/25 to-transparent" />
          <div className="relative z-10 p-6 pb-28 md:p-10 md:pb-28">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
              <span>Christmas Territory</span>
              <span aria-hidden="true">·</span>
              <span>Snowball</span>
              {isSanta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-white">
                    <Check className="h-3.5 w-3.5 text-sky-300" />
                    Selected
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display mt-1 text-4xl md:text-6xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_16px_rgba(0,0,0,0.5)]">
              Santa Claus
            </h2>
            <p className="mt-1.5 max-w-xs text-sm text-sky-100/90">
              Throws straight-line snowballs and steals stuffed bananas from Maveli&apos;s locker.
            </p>
          </div>
        </button>

        {/* Maveli Panel (Green, Yellow & Orange) */}
        <button
          type="button"
          onClick={() => onSelect('maveli')}
          className={`anim-maveli-in group relative flex h-full w-full flex-col justify-end overflow-hidden text-left transition-all duration-200 cursor-pointer focus-visible:outline-none ${
            isMaveli
              ? 'ring-4 ring-inset ring-yellow-300 z-10'
              : 'opacity-72 hover:opacity-95'
          }`}
          style={{
            background:
              'linear-gradient(145deg, #14532d 0%, #16a34a 52%, #ea580c 100%)',
          }}
        >
          <img
            src={MAVELI_IMG}
            alt="King Maveli wearing a golden crown and kasavu mundu holding a banana"
            referrerPolicy="no-referrer"
            className={`absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 ${
              isMaveli ? 'scale-[1.04]' : 'scale-100 group-hover:scale-[1.02]'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161e0c]/95 via-[#161e0c]/25 to-transparent" />
          <div className="relative z-10 flex flex-col items-start md:items-end p-6 pb-28 md:p-10 md:pb-28 md:text-right">
            <div className="flex items-center gap-2 text-xs font-semibold text-yellow-200">
              {isMaveli && (
                <>
                  <span className="inline-flex items-center gap-1 text-white">
                    <Check className="h-3.5 w-3.5 text-yellow-300" />
                    Selected
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>Kerala Territory</span>
              <span aria-hidden="true">·</span>
              <span>Banana</span>
            </div>
            <h2 className="font-display mt-1 text-4xl md:text-6xl font-extrabold tracking-tight text-yellow-300 drop-shadow-[0_6px_16px_rgba(0,0,0,0.5)]">
              King Maveli
            </h2>
            <p className="mt-1.5 max-w-xs text-sm text-amber-50/90">
              Throws straight-line bananas and steals Christmas gifts from Santa&apos;s locker.
            </p>
          </div>
        </button>
      </div>

      {/* Slammed Center VS Crest */}
      <div
        aria-hidden="true"
        className="anim-vs-slam pointer-events-none fixed left-1/2 top-1/2 z-20 hidden md:flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#0b1322] shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
      >
        <span className="font-display text-4xl font-extrabold italic tracking-tighter text-white">
          VS
        </span>
      </div>

      {/* Top Navigation */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between p-5 md:p-7">
        <button
          type="button"
          onClick={onBack}
          className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0d1729]/88 px-4 py-2 text-sm font-semibold text-white border border-white/15 transition-colors hover:bg-[#172846] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <div className="rounded-lg bg-[#0d1729]/88 px-4 py-2 text-xs md:text-sm font-semibold text-white border border-white/15">
          Choose Your Fighter
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-center p-5 md:p-7">
        <button
          type="button"
          onClick={onContinue}
          className={`pointer-events-auto font-display inline-flex min-h-13 items-center gap-2.5 rounded-xl px-9 py-3 text-lg font-extrabold tracking-tight text-slate-950 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] cursor-pointer whitespace-nowrap ${
            isSanta ? 'bg-sky-300 hover:bg-sky-200' : 'bg-yellow-300 hover:bg-yellow-200'
          }`}
        >
          Lock In {isSanta ? 'Santa' : 'Maveli'}
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
