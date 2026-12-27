import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { globalAudioEngine } from '../utils/audioEngine';

// Single active heartbeat engine across the entire app
export const globalHeartbeatEngine = globalAudioEngine;

if (typeof window !== 'undefined') {
  window.heartbeatEngine = globalHeartbeatEngine;
}

// ============================================================================
// REACT CONTEXT & PROVIDER
// Provides stable action methods to scenes without causing re-render storms on every pulse
// ============================================================================

const HeartbeatContext = createContext(null);

export function HeartbeatProvider({ children }) {
  useEffect(() => {
    // Auto-init audio engine on first mount
    globalHeartbeatEngine.init();
  }, []);

  const setTargetBPM = useCallback((bpm, volume) => {
    globalHeartbeatEngine.setTargetBPM(bpm, volume);
  }, []);

  const silence = useCallback((ms) => {
    globalHeartbeatEngine.silence(ms);
  }, []);

  const start = useCallback(() => {
    globalHeartbeatEngine.start();
  }, []);

  const pause = useCallback(() => {
    globalHeartbeatEngine.pause();
  }, []);

  const resume = useCallback(() => {
    globalHeartbeatEngine.resume();
  }, []);

  // Stable memoized context value - prevents tree-wide re-renders on heartbeats
  const contextValue = useMemo(() => ({
    get currentBPM() {
      return Math.round(globalHeartbeatEngine.currentBPM || 54);
    },
    get pulseState() {
      return 'IDLE';
    },
    get intensity() {
      return globalHeartbeatEngine.currentVolume || 0.24;
    },
    setTargetBPM,
    silence,
    start,
    pause,
    resume,
    engine: globalHeartbeatEngine,
  }), [setTargetBPM, silence, start, pause, resume]);

  return (
    <HeartbeatContext.Provider value={contextValue}>
      {children}
    </HeartbeatContext.Provider>
  );
}

export function useHeartbeat() {
  const context = useContext(HeartbeatContext);
  if (!context) {
    return {
      currentBPM: 54,
      pulseState: 'IDLE',
      intensity: 0.24,
      setTargetBPM: (bpm, vol) => globalHeartbeatEngine.setTargetBPM(bpm, vol),
      silence: (ms) => globalHeartbeatEngine.silence(ms),
      start: () => globalHeartbeatEngine.start(),
      pause: () => globalHeartbeatEngine.pause(),
      resume: () => globalHeartbeatEngine.resume(),
      engine: globalHeartbeatEngine,
    };
  }
  return context;
}

// ============================================================================
// VISUAL AUDIO SYNCHRONIZATION OVERLAY
// - Subscribes locally to beat pulses so ONLY this lightweight overlay updates
// - Completely insulates the rest of the React component tree from re-renders
// ============================================================================

export const HeartbeatVisualSync = React.memo(function HeartbeatVisualSync() {
  const vignetteRef = useRef(null);
  const auraRef = useRef(null);
  const sparklesRef = useRef(null);

  useEffect(() => {
    let idleTimer = null;

    const unsubscribe = globalHeartbeatEngine.subscribeBeat((type, bpm) => {
      const normalizedScale = Math.min(1.0, Math.max(0.1, (Math.round(bpm) - 50) / 95));
      const isLub = type === 'LUB';
      const isDub = type === 'DUB';

      if (vignetteRef.current) {
        vignetteRef.current.style.opacity = isLub ? String(0.35 + normalizedScale * 0.65) : '0.15';
        vignetteRef.current.style.transform = isLub ? `scale(${1 + normalizedScale * 0.015})` : 'scale(1)';
      }

      if (auraRef.current) {
        auraRef.current.style.opacity = isLub ? String(0.35 + normalizedScale * 0.65) : '0.15';
        auraRef.current.style.transform = isLub ? `translate(-50%, -50%) scale(${1 + normalizedScale * 0.35})` : 'translate(-50%, -50%) scale(0.85)';
      }

      if (sparklesRef.current) {
        sparklesRef.current.style.opacity = isDub ? String(0.75 + normalizedScale * 0.25) : '0.2';
      }

      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (vignetteRef.current) {
          vignetteRef.current.style.opacity = '0.15';
          vignetteRef.current.style.transform = 'scale(1)';
        }
        if (auraRef.current) {
          auraRef.current.style.opacity = '0.15';
          auraRef.current.style.transform = 'translate(-50%, -50%) scale(0.85)';
        }
        if (sparklesRef.current) {
          sparklesRef.current.style.opacity = '0.2';
        }
      }, 140);
    });

    return () => {
      unsubscribe();
      if (idleTimer) clearTimeout(idleTimer);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[12] overflow-hidden select-none">
      {/* Subtle Screen-Edge Vignette Breathing on LUB (GPU opacity/transform only) */}
      <div
        ref={vignetteRef}
        className="absolute inset-0 transition-[opacity,transform] duration-200 ease-out will-change-[opacity,transform]"
        style={{
          opacity: 0.15,
          background: 'radial-gradient(circle at center, transparent 55%, rgba(244, 63, 94, 0.32) 100%)',
        }}
      />

      {/* Gentle Center Heart Ambient Aura (static radial-gradient, GPU transform/opacity only) */}
      <div
        ref={auraRef}
        className="absolute top-1/2 left-1/2 rounded-full transition-[opacity,transform] duration-200 ease-out pointer-events-none will-change-[opacity,transform]"
        style={{
          width: '460px',
          height: '460px',
          opacity: 0.15,
          transform: 'translate(-50%, -50%) scale(0.85)',
          background: 'radial-gradient(circle, rgba(244, 63, 94, 0.22) 0%, rgba(244, 63, 94, 0.06) 40%, transparent 70%)',
        }}
      />

      {/* Subtle Floating Sparkle Dots Brightening on DUB */}
      <div
        ref={sparklesRef}
        className="absolute inset-0 transition-opacity duration-150 ease-out pointer-events-none will-change-[opacity]"
        style={{ opacity: 0.2 }}
      >
        <div className="absolute top-[20%] left-[15%] w-1.5 h-1.5 rounded-full bg-pink-300" />
        <div className="absolute top-[35%] right-[18%] w-2 h-2 rounded-full bg-rose-400" />
        <div className="absolute bottom-[28%] left-[22%] w-1.5 h-1.5 rounded-full bg-pink-200" />
        <div className="absolute bottom-[20%] right-[25%] w-2 h-2 rounded-full bg-rose-300" />
      </div>
    </div>
  );
});
