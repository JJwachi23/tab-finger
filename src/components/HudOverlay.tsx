import {
  Hand,
  MessageSquareText,
  Mic,
  MicOff,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { QUICK_COMMAND_CHIPS } from '../commands/commandParser';
import { FEATURED_THEME_IDS, SKELETON_THEMES, type ThemeId } from '../commands/themes';
import {
  TAP_FINGERS,
  type FingerSlotId,
  type HandSide,
} from '../vision/fingerTapDetector';
import {
  FINGER_DISPLAY_NAMES,
  WORD_PRESETS,
  type FingerWordMap,
} from '../voice/fingerWordMappings';
import type { SpeechStatus } from '../voice/speechController';
import type { VoiceOption } from '../voice/speechSpeaker';

export type AppMode = 'tap-speak' | 'voice-fx';

export interface CommandHistoryEntry {
  id: number;
  label: string;
  rawTranscript: string;
  matched: boolean;
}

export interface VisualConfig {
  themeId: ThemeId;
  glowLevel: 'low' | 'medium' | 'high';
  thickness: 'thin' | 'normal' | 'thick';
  showLandmarkNumbers: boolean;
  showFingerLabels: boolean;
  lightningEnabled: boolean;
  trailEnabled: boolean;
  dimming: number;
  mirrored: boolean;
}

export interface TtsConfig {
  voiceURI: string;
  rate: number;
  pitch: number;
  interrupt: boolean;
}

interface HudOverlayProps {
  mode: AppMode;
  fps: number;
  handCount: number;
  isPalmOpen: boolean;
  isPinching: boolean;
  activeSlots: FingerSlotId[];
  lastTappedSlot: FingerSlotId | null;
  speechStatus: SpeechStatus;
  speechSupported: boolean;
  ttsSupported: boolean;
  interimTranscript: string;
  toast: { text: string; matched: boolean } | null;
  muted: boolean;
  drawerOpen: boolean;
  config: VisualConfig;
  wordMap: FingerWordMap;
  ttsConfig: TtsConfig;
  voices: VoiceOption[];
  sentenceWords: string[];
  history: CommandHistoryEntry[];
  onChangeMode: (mode: AppMode) => void;
  onToggleMute: () => void;
  onToggleDrawer: () => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onRunPhrase: (phrase: string) => void;
  onUpdateConfig: (patch: Partial<VisualConfig>) => void;
  onUpdateWord: (slotId: FingerSlotId, word: string) => void;
  onApplyPreset: (words: FingerWordMap) => void;
  onTestSlot: (slotId: FingerSlotId) => void;
  onUpdateTts: (patch: Partial<TtsConfig>) => void;
  onSpeakSentence: () => void;
  onClearSentence: () => void;
}

const SOLID_THEMES: ThemeId[] = ['red', 'blue', 'green', 'purple', 'pink', 'cyan', 'white'];
const HAND_SIDES: Array<{ side: HandSide; title: string }> = [
  { side: 'right', title: 'Right Hand (R)' },
  { side: 'left', title: 'Left Hand (L)' },
];

export function HudOverlay({
  mode,
  fps,
  handCount,
  isPalmOpen,
  isPinching,
  activeSlots,
  lastTappedSlot,
  speechStatus,
  speechSupported,
  ttsSupported,
  interimTranscript,
  toast,
  muted,
  drawerOpen,
  config,
  wordMap,
  ttsConfig,
  voices,
  sentenceWords,
  history,
  onChangeMode,
  onToggleMute,
  onToggleDrawer,
  onSelectTheme,
  onRunPhrase,
  onUpdateConfig,
  onUpdateWord,
  onApplyPreset,
  onTestSlot,
  onUpdateTts,
  onSpeakSentence,
  onClearSentence,
}: HudOverlayProps) {
  const anyTapActive = mode === 'tap-speak' ? activeSlots.length > 0 : isPinching;
  const handStatusText =
    handCount === 0
      ? 'Show Palm'
      : anyTapActive
        ? mode === 'tap-speak'
          ? 'Finger Tapped'
          : 'Pinch Active'
        : isPalmOpen
          ? handCount > 1
            ? `${handCount} Palms Open`
            : 'Palm Open'
          : handCount > 1
            ? `${handCount} Hands`
            : 'Hand Tracked';

  const handDotClass =
    handCount === 0 ? '' : anyTapActive ? 'amber' : isPalmOpen ? 'green' : 'cyan';

  const isListening = speechStatus === 'listening';
  const activeTheme = SKELETON_THEMES[config.themeId];

  return (
    <div className="hud-layer">
      {/* Top Status Bar */}
      <div className="hud-top-bar">
        <div className="hud-group">
          <div className="glass-pill brand-pill">
            <Sparkles size={14} color="#38bdf8" />
            TAP FINGER
          </div>

          {/* Primary Mode Switch */}
          <div className="mode-switch" role="tablist" aria-label="Interaction mode">
            <button
              role="tab"
              aria-selected={mode === 'tap-speak'}
              className={`mode-switch-btn ${mode === 'tap-speak' ? 'active' : ''}`}
              onClick={() => onChangeMode('tap-speak')}
            >
              <MessageSquareText size={14} />
              Tap-to-Speak
            </button>
            <button
              role="tab"
              aria-selected={mode === 'voice-fx'}
              className={`mode-switch-btn ${mode === 'voice-fx' ? 'active' : ''}`}
              onClick={() => onChangeMode('voice-fx')}
            >
              <Mic size={14} />
              Voice FX
            </button>
          </div>

          <div className="glass-pill">
            <span className={`status-dot ${handDotClass}`} />
            <Hand size={13} />
            <span>{handStatusText}</span>
          </div>

          <div className="glass-pill mono">{fps} FPS</div>
        </div>

        <div className="hud-group">
          {mode === 'voice-fx' && (
            <div className="glass-pill">
              <span
                className={`status-dot ${
                  !speechSupported
                    ? 'red'
                    : isListening
                      ? 'amber'
                      : speechStatus === 'error'
                        ? 'red'
                        : 'green'
                }`}
              />
              {isListening ? (
                <Mic size={13} color="#facc15" />
              ) : speechSupported ? (
                <Mic size={13} />
              ) : (
                <MicOff size={13} />
              )}
              <span>
                {!speechSupported
                  ? 'Voice Unsupported'
                  : isListening
                    ? 'Listening (en-US)'
                    : 'Pinch-to-Talk Ready'}
              </span>
            </div>
          )}

          <button
            className={`icon-btn ${muted ? '' : 'active'}`}
            onClick={onToggleMute}
            title={muted ? 'Unmute Sound & Speech' : 'Mute Sound & Speech'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button
            className={`icon-btn ${drawerOpen ? 'active' : ''}`}
            onClick={onToggleDrawer}
            title="Toggle Controls Drawer"
          >
            {drawerOpen ? <X size={15} /> : <SlidersHorizontal size={15} />}
            <span>Controls</span>
          </button>
        </div>
      </div>

      {/* Collapsible Side Drawer */}
      {drawerOpen && (
        <aside className="drawer-panel">
          {mode === 'tap-speak' ? (
            <>
              {!ttsSupported && (
                <div className="unsupported-banner">
                  Speech Synthesis (TTS) is unavailable in this browser. Floating word visual
                  popups will still work.
                </div>
              )}

              <div>
                <div className="drawer-section-title">Word Presets</div>
                <div className="chip-wrap">
                  {WORD_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      className="cmd-chip"
                      onClick={() => onApplyPreset(preset.words)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="drawer-section-title">Finger Tap Words (Thumb + Finger)</div>
                {HAND_SIDES.map(({ side, title }) => (
                  <div key={side} className="hand-editor-group">
                    <div className="hand-editor-heading">
                      <span>{title}</span>
                    </div>
                    {TAP_FINGERS.map((finger) => {
                      const slotId: FingerSlotId = `${side}-${finger}`;
                      const isActive =
                        activeSlots.includes(slotId) || lastTappedSlot === slotId;
                      const dotColor = activeTheme.fingers[finger];
                      return (
                        <div
                          key={slotId}
                          className={`finger-slot-row ${isActive ? 'active' : ''}`}
                        >
                          <span className="finger-slot-label">
                            <span className="finger-dot" style={{ background: dotColor }} />
                            {FINGER_DISPLAY_NAMES[finger]}
                          </span>
                          <input
                            type="text"
                            className="finger-word-input"
                            value={wordMap[slotId]}
                            placeholder="Word..."
                            onChange={(e) => onUpdateWord(slotId, e.target.value)}
                          />
                          <button
                            className="slot-play-btn"
                            onClick={() => onTestSlot(slotId)}
                            title={`Speak "${wordMap[slotId]}"`}
                          >
                            <Play size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div>
                <div className="drawer-section-title">Voice (TTS) Settings</div>

                {voices.length > 0 && (
                  <div className="control-row">
                    <span>Voice</span>
                    <select
                      className="voice-select"
                      value={ttsConfig.voiceURI}
                      onChange={(e) => onUpdateTts({ voiceURI: e.target.value })}
                    >
                      <option value="">Default English</option>
                      {voices.slice(0, 35).map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="control-row">
                  <span>Speed ({ttsConfig.rate.toFixed(2)}x)</span>
                  <input
                    type="range"
                    min={0.7}
                    max={1.8}
                    step={0.05}
                    value={ttsConfig.rate}
                    onChange={(e) => onUpdateTts({ rate: Number(e.target.value) })}
                  />
                </div>

                <div className="control-row">
                  <span>Pitch ({ttsConfig.pitch.toFixed(2)})</span>
                  <input
                    type="range"
                    min={0.5}
                    max={1.8}
                    step={0.05}
                    value={ttsConfig.pitch}
                    onChange={(e) => onUpdateTts({ pitch: Number(e.target.value) })}
                  />
                </div>

                <div className="control-row">
                  <span>Rapid Tap</span>
                  <button
                    className={`cmd-chip ${ttsConfig.interrupt ? 'active' : ''}`}
                    onClick={() => onUpdateTts({ interrupt: !ttsConfig.interrupt })}
                    title="Interrupt speaks immediately; Queue speaks tapped words in order"
                  >
                    {ttsConfig.interrupt ? 'Instant' : 'Queue'}
                  </button>
                </div>

                <div className="control-row">
                  <span>Fingertip Tags</span>
                  <button
                    className={`cmd-chip ${config.showFingerLabels ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateConfig({ showFingerLabels: !config.showFingerLabels })
                    }
                  >
                    {config.showFingerLabels ? 'Shown' : 'Hidden'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              {!speechSupported && (
                <div className="unsupported-banner">
                  Web Speech API is not supported in this browser. Open in <strong>Chrome</strong>{' '}
                  or <strong>Edge</strong> for Pinch-to-Talk voice, or click any command chip
                  below.
                </div>
              )}

              <div>
                <div className="drawer-section-title">Voice Commands (click to test)</div>
                <div className="chip-wrap">
                  {QUICK_COMMAND_CHIPS.map((chip) => {
                    const isActive =
                      (chip.phrase === 'lightning' && config.lightningEnabled) ||
                      (chip.phrase === 'trail' && config.trailEnabled) ||
                      (chip.phrase === 'landmarks' && config.showLandmarkNumbers);
                    return (
                      <button
                        key={chip.phrase}
                        className={`cmd-chip ${isActive ? 'active' : ''}`}
                        onClick={() => onRunPhrase(chip.phrase)}
                      >
                        &ldquo;{chip.phrase}&rdquo;
                      </button>
                    );
                  })}
                </div>
              </div>

              {history.length > 0 && (
                <div>
                  <div className="drawer-section-title">Recent Commands</div>
                  <div className="history-list">
                    {history.map((item) => (
                      <div key={item.id} className="history-item">
                        <span className="history-phrase">{item.label}</span>
                        <span className="history-raw mono">&ldquo;{item.rawTranscript}&rdquo;</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Shared Skeleton Theme & Appearance Controls */}
          <div>
            <div className="drawer-section-title">Skeleton Theme</div>
            <div className="theme-grid">
              {FEATURED_THEME_IDS.map((id) => {
                const theme = SKELETON_THEMES[id];
                return (
                  <button
                    key={id}
                    className={`theme-btn ${config.themeId === id ? 'active' : ''}`}
                    onClick={() => onSelectTheme(id)}
                  >
                    <span className="theme-swatch" style={{ background: theme.swatch }} />
                    <span>{theme.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="solid-color-row">
              {SOLID_THEMES.map((id) => {
                const theme = SKELETON_THEMES[id];
                return (
                  <button
                    key={id}
                    className={`color-dot-btn ${config.themeId === id ? 'active' : ''}`}
                    style={{ background: theme.swatch }}
                    onClick={() => onSelectTheme(id)}
                    title={theme.label}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <div className="drawer-section-title">Skeleton &amp; Backdrop</div>

            <div className="control-row">
              <span>Backdrop Dim</span>
              <input
                type="range"
                min={0}
                max={0.88}
                step={0.04}
                value={config.dimming}
                onChange={(e) => onUpdateConfig({ dimming: Number(e.target.value) })}
              />
            </div>

            <div className="control-row">
              <span>Neon Glow</span>
              <div className="segmented">
                {(['low', 'medium', 'high'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    className={config.glowLevel === lvl ? 'active' : ''}
                    onClick={() => onUpdateConfig({ glowLevel: lvl })}
                  >
                    {lvl === 'medium' ? 'Med' : lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-row">
              <span>Bone Size</span>
              <div className="segmented">
                {(['thin', 'normal', 'thick'] as const).map((sz) => (
                  <button
                    key={sz}
                    className={config.thickness === sz ? 'active' : ''}
                    onClick={() => onUpdateConfig({ thickness: sz })}
                  >
                    {sz === 'normal' ? 'Med' : sz.charAt(0).toUpperCase() + sz.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-row">
              <span>Mirror Camera</span>
              <button
                className={`cmd-chip ${config.mirrored ? 'active' : ''}`}
                onClick={() => onUpdateConfig({ mirrored: !config.mirrored })}
              >
                {config.mirrored ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Center-Bottom Live Dock */}
      <div className="voice-dock">
        {toast && (
          <div className={`command-toast ${toast.matched ? 'matched' : 'unmatched'}`}>
            {toast.text}
          </div>
        )}

        {mode === 'tap-speak' ? (
          sentenceWords.length > 0 ? (
            <div className="sentence-bar">
              <div className="sentence-words">
                {sentenceWords.map((word, idx) => (
                  <span key={`${word}-${idx}`} className="sentence-token">
                    {word}
                  </span>
                ))}
              </div>
              <div className="sentence-actions">
                <button
                  className="sentence-btn primary"
                  onClick={onSpeakSentence}
                  title="Speak full sentence"
                >
                  <Play size={12} />
                  Speak
                </button>
                <button
                  className="sentence-btn"
                  onClick={onClearSentence}
                  title="Clear sentence"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ) : (
            <div className="hint-pill">
              Tap <strong>Thumb + Index</strong> to say{' '}
              <strong>&ldquo;{wordMap['right-index'] || 'I'}&rdquo;</strong> — or tap any finger on
              Left / Right hand to speak!
            </div>
          )
        ) : isListening ? (
          <div className="voice-listening-pill">
            <div className="voice-wave">
              <span />
              <span />
              <span />
              <span />
            </div>
            <span>
              {interimTranscript
                ? `“${interimTranscript}”`
                : 'Listening… say "fireworks", "cyberpunk", "lightning", "trail"…'}
            </span>
          </div>
        ) : (
          <div className="hint-pill">
            Pinch <strong>Thumb + Index</strong> (or hold <strong>Space</strong>) &amp; speak an
            English command, then release
          </div>
        )}
      </div>
    </div>
  );
}
