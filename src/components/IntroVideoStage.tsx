import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Film, Upload } from 'lucide-react';
import type { TeamId } from '../game/types';

interface IntroVideoStageProps {
  selectedTeam: TeamId;
  videoUrl: string | null;
  onVideoSelected: (url: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

const SANTA_IMG = './src/assets/images/santa_portrait_1797995065673.jpg';
const MAVELI_IMG = './src/assets/images/maveli_portrait_1797995066919.jpg';

export function IntroVideoStage({
  selectedTeam,
  videoUrl,
  onVideoSelected,
  onBack,
  onContinue,
}: IntroVideoStageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    setVideoError(false);
  }, [videoUrl]);

  const isSanta = selectedTeam === 'santa';
  const fighterName = isSanta ? 'Santa Claus' : 'King Maveli';
  const poster = isSanta ? SANTA_IMG : MAVELI_IMG;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    onVideoSelected(objectUrl);
  };

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden text-white"
      style={{
        background: isSanta
          ? 'linear-gradient(135deg, #0b1830 0%, #7f1d1d 55%, #0369a1 100%)'
          : 'linear-gradient(135deg, #0c2113 0%, #15803d 52%, #c2410c 100%)',
      }}
    >
      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between p-5 md:p-7">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0d1729]/85 px-4 py-2 text-sm font-semibold text-white border border-white/15 hover:bg-[#172846] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <span className="text-xs md:text-sm font-semibold text-white/90">
          Character Introduction
        </span>
      </div>

      {/* Center Video / Animated Showcase */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/20 bg-black/75 shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
          {videoUrl && !videoError ? (
            <video
              key={videoUrl}
              src={videoUrl}
              poster={poster}
              controls
              autoPlay
              playsInline
              onEnded={onContinue}
              onError={() => setVideoError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center">
              <img
                src={poster}
                alt={`${fighterName} intro poster`}
                referrerPolicy="no-referrer"
                className="anim-slow-drift absolute inset-0 h-full w-full object-cover object-top opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/45 to-black/35" />
              <div className="relative z-10 flex max-w-md flex-col items-center px-6 text-center">
                <Film className="mb-3 h-10 w-10 text-white/85" />
                <h2 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight">
                  {fighterName}
                </h2>
                <p className="mt-2 text-sm text-slate-200">
                  Intro video slot ready. Preview your own MP4 or WebM clip here, or continue straight to mode selection.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white/15 px-5 py-2.5 text-sm font-semibold text-white border border-white/25 hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" />
                  Load Intro Video
                </button>
              </div>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 flex items-center justify-center gap-4 p-5 md:p-7">
        <button
          type="button"
          onClick={onContinue}
          className={`font-display inline-flex min-h-12 items-center gap-2 rounded-xl px-8 py-3 text-base font-extrabold text-slate-950 shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98] cursor-pointer whitespace-nowrap ${
            isSanta ? 'bg-sky-300 hover:bg-sky-200' : 'bg-yellow-300 hover:bg-yellow-200'
          }`}
        >
          {videoUrl ? 'Continue' : 'Skip & Continue'}
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
