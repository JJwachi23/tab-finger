import { Camera, Hand, Loader2, Sparkles, Volume2 } from 'lucide-react';

interface StartScreenProps {
  loading: boolean;
  error: string | null;
  speechSupported: boolean;
  onStart: () => void;
}

export function StartScreen({
  loading,
  error,
  speechSupported,
  onStart,
}: StartScreenProps) {
  return (
    <div className="start-screen">
      <div className="start-card">
        <div className="start-badge">
          <Sparkles size={14} />
          Hand Skeleton + Tap-to-Speak
        </div>

        <h1 className="start-title">Tap Finger</h1>
        <p className="start-subtitle">
          Show your palm for a real-time multi-color neon skeleton, then tap your fingers to speak
          custom words aloud — or switch to Voice FX for pinch-to-talk visual effects.
        </p>

        <div className="steps-grid">
          <div className="step-card">
            <div className="step-card-head">
              <Hand size={16} color="#38bdf8" />
              1. Show Your Palm
            </div>
            <p>
              Tracks both Left &amp; Right hands at 60fps with glowing colored bones and live
              fingertip word labels.
            </p>
          </div>

          <div className="step-card">
            <div className="step-card-head">
              <Volume2 size={16} color="#facc15" />
              2. Tap to Speak
            </div>
            <p>
              Tap Thumb + Index to say &ldquo;I&rdquo;, or customize all 8 Left &amp; Right finger
              taps to build spoken sentences!
            </p>
          </div>
        </div>

        <button className="start-btn" onClick={onStart} disabled={loading}>
          {loading ? (
            <>
              <Loader2 size={18} className="spin" />
              Initializing Camera &amp; Hand Tracker...
            </>
          ) : (
            <>
              <Camera size={18} />
              Enable Camera &amp; Start
            </>
          )}
        </button>

        {error && <div className="start-error">{error}</div>}

        <p className="start-footnote">
          {speechSupported
            ? 'All hand tracking runs locally on your device. Switch between Tap-to-Speak and Voice FX anytime.'
            : 'Hand tracking & Tap-to-Speak TTS work locally. For Voice FX speech recognition, use Chrome or Edge.'}
        </p>
      </div>
    </div>
  );
}
