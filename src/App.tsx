import { useCallback, useEffect, useRef, useState } from 'react';
import { Home, Play, RotateCcw } from 'lucide-react';
import { CharacterSelect } from './components/CharacterSelect';
import { IntroVideoStage } from './components/IntroVideoStage';
import { MainMenu } from './components/MainMenu';
import { MatchHud } from './components/MatchHud';
import { MatchResults } from './components/MatchResults';
import { ModeSelect } from './components/ModeSelect';
import { UnityPrepStudio } from './components/UnityPrepStudio';
import { soundEngine } from './game/audio/soundEngine';
import { SceneManager, type CameraPreset, type SceneFeedback } from './game/rendering/sceneManager';
import type { AiDifficulty, MatchHudSnapshot, ScreenId, TeamId } from './game/types';

const INITIAL_FEEDBACK: SceneFeedback = {
  hitMarker: 0,
  recoilBloom: 0,
  targetLocked: false,
  screenFlash: 'none',
  screenFlashStrength: 0,
  weatherBlend: 0.5,
};

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('menu');
  const [selectedTeam, setSelectedTeam] = useState<TeamId>('santa');
  const [difficulty, setDifficulty] = useState<AiDifficulty>('competitive');
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('action');
  const [feedback, setFeedback] = useState<SceneFeedback>(INITIAL_FEEDBACK);
  const [introVideos, setIntroVideos] = useState<Record<TeamId, string | null>>({
    santa: null,
    maveli: null,
  });
  const [hud, setHud] = useState<MatchHudSnapshot | null>(null);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const sceneManagerRef = useRef<SceneManager | null>(null);

  // Mount & cleanly dispose the Three.js match scene ONLY while in match/results
  const inArena = screen === 'match' || screen === 'results';

  useEffect(() => {
    if (!inArena) return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const manager = new SceneManager(
      mount,
      selectedTeam,
      difficulty,
      (snapshot) => {
        setHud(snapshot);
        if (snapshot.status === 'ended') {
          setPaused(false);
          setScreen('results');
        }
      },
      (fb) => {
        setFeedback(fb);
      },
    );
    sceneManagerRef.current = manager;
    setCameraPreset(manager.getCameraPreset());

    return () => {
      manager.dispose();
      sceneManagerRef.current = null;
    };
  }, [inArena, selectedTeam, difficulty]);

  // Keyboard shortcuts during match: P / Esc (Pause), V / C (First-Person <-> Third-Person toggle)
  useEffect(() => {
    if (screen !== 'match') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          sceneManagerRef.current?.setPaused(next);
          return next;
        });
      } else if (e.code === 'KeyV' || e.code === 'KeyC') {
        e.preventDefault();
        if (sceneManagerRef.current) {
          setCameraPreset(sceneManagerRef.current.toggleFirstPerson());
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const handleToggleMute = useCallback(() => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  }, []);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      sceneManagerRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleToggleFirstPerson = useCallback(() => {
    if (sceneManagerRef.current) {
      setCameraPreset(sceneManagerRef.current.toggleFirstPerson());
    }
  }, []);

  const handleCycleCameraAngle = useCallback(() => {
    soundEngine.playUiSelect();
    if (sceneManagerRef.current) {
      setCameraPreset(sceneManagerRef.current.cycleCameraPreset());
    }
  }, []);

  const handleSelectCharacter = useCallback((team: TeamId) => {
    setSelectedTeam(team);
    soundEngine.playCharacterLock(team);
  }, []);

  const handleVideoSelected = useCallback(
    (url: string) => {
      setIntroVideos((prev) => ({ ...prev, [selectedTeam]: url }));
    },
    [selectedTeam],
  );

  const handleStartMatch = useCallback(() => {
    soundEngine.playUiSelect();
    setPaused(false);
    setHud(null);
    setFeedback(INITIAL_FEEDBACK);
    setScreen('match');
  }, []);

  const handleRematch = useCallback(() => {
    soundEngine.playUiSelect();
    setPaused(false);
    setFeedback(INITIAL_FEEDBACK);
    sceneManagerRef.current?.restartMatch();
    setCameraPreset('action');
    setScreen('match');
  }, []);

  const handleExitMenu = useCallback(() => {
    soundEngine.playUiSelect();
    setPaused(false);
    setHud(null);
    setFeedback(INITIAL_FEEDBACK);
    setScreen('menu');
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1626]">
      {screen === 'menu' && (
        <MainMenu
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenPrepKit={() => {
            soundEngine.playUiSelect();
            setScreen('unity-prep');
          }}
          onPlay={() => {
            soundEngine.playUiSelect();
            setScreen('character-select');
          }}
        />
      )}

      {screen === 'unity-prep' && (
        <UnityPrepStudio
          onBack={() => {
            soundEngine.playUiSelect();
            setScreen('menu');
          }}
        />
      )}

      {screen === 'character-select' && (
        <CharacterSelect
          selectedTeam={selectedTeam}
          onSelect={handleSelectCharacter}
          onBack={() => {
            soundEngine.playUiSelect();
            setScreen('menu');
          }}
          onContinue={() => {
            soundEngine.playCharacterLock(selectedTeam);
            setScreen('mode-select');
          }}
        />
      )}

      {screen === 'intro-video' && (
        <IntroVideoStage
          selectedTeam={selectedTeam}
          videoUrl={introVideos[selectedTeam]}
          onVideoSelected={handleVideoSelected}
          onBack={() => {
            soundEngine.playUiSelect();
            setScreen('character-select');
          }}
          onContinue={() => {
            soundEngine.playUiSelect();
            setScreen('mode-select');
          }}
        />
      )}

      {screen === 'mode-select' && (
        <ModeSelect
          selectedTeam={selectedTeam}
          difficulty={difficulty}
          onChangeDifficulty={(diff) => {
            soundEngine.playUiSelect();
            setDifficulty(diff);
          }}
          onBack={() => {
            soundEngine.playUiSelect();
            setScreen('character-select');
          }}
          onStartMatch={handleStartMatch}
        />
      )}

      {inArena && (
        <div className="relative h-full w-full">
          {/* Isolated WebGL canvas mount — sibling to React HUD overlays */}
          <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

          {hud && screen === 'match' && (
            <MatchHud
              hud={hud}
              feedback={feedback}
              muted={muted}
              paused={paused}
              cameraPreset={cameraPreset}
              onToggleFirstPerson={handleToggleFirstPerson}
              onCycleCameraAngle={handleCycleCameraAngle}
              onTogglePause={handleTogglePause}
              onToggleMute={handleToggleMute}
              onResetCamera={() => {
                sceneManagerRef.current?.resetCameraBehindPlayer();
                setCameraPreset('action');
              }}
              onExitMenu={handleExitMenu}
              onJoystickMove={(x, y) => sceneManagerRef.current?.getInputController().setTouchMove(x, y)}
              onJoystickAim={(x, y) => sceneManagerRef.current?.getInputController().setTouchAim(x, y)}
              onCollect={() => sceneManagerRef.current?.getInputController().triggerCollect()}
              onThrow={() => sceneManagerRef.current?.getInputController().triggerThrow()}
              onInteract={() => sceneManagerRef.current?.getInputController().triggerInteract()}
            />
          )}

          {paused && screen === 'match' && (
            <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08101d]/76 p-5">
              <div className="anim-pop w-full max-w-sm rounded-2xl border border-white/20 bg-[#0f1b2f] p-6 text-center text-white shadow-2xl">
                <h2 className="font-display text-2xl font-extrabold">Match Paused</h2>
                <p className="mt-1 text-xs text-slate-300">
                  Press P or Esc to resume · V for 1st/3rd Person
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="font-display inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-extrabold text-slate-950 hover:bg-slate-100 cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={handleRematch}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Restart Match
                  </button>
                  <button
                    type="button"
                    onClick={handleExitMenu}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-transparent px-6 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <Home className="h-4 w-4" />
                    Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {hud && screen === 'results' && (
            <MatchResults hud={hud} onRematch={handleRematch} onMenu={handleExitMenu} />
          )}
        </div>
      )}
    </div>
  );
}
