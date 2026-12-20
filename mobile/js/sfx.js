/**
 * Tabboz Simulator Mobile - Retro 90s Chip SFX Synthesizer
 *
 * Pure client-side WebAudio API synthesizer (zero external audio files,
 * zero network calls) with persistent mute toggle in localStorage.
 */
((TM) => {
    'use strict';

    const STORAGE_KEY = 'tabboz_mobile_sfx_enabled';

    let _ctx = null;

    function getStorage(storage) {
        if (storage !== undefined) return storage;
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                return window.localStorage;
            }
        } catch (e) {}
        return null;
    }

    function isEnabled(storage) {
        const st = getStorage(storage);
        if (!st || typeof st.getItem !== 'function') return true;
        try {
            return st.getItem(STORAGE_KEY) !== '0';
        } catch (e) {
            return true;
        }
    }

    function setEnabled(enabled, storage) {
        const next = Boolean(enabled);
        const st = getStorage(storage);
        if (st && typeof st.setItem === 'function') {
            try {
                st.setItem(STORAGE_KEY, next ? '1' : '0');
            } catch (e) {}
        }
        return next;
    }

    function toggleEnabled(storage) {
        return setEnabled(!isEnabled(storage), storage);
    }

    function ensureContext() {
        if (!_ctx) {
            const AudioCtx = typeof window !== 'undefined'
                ? (window.AudioContext || window.webkitAudioContext)
                : null;
            if (typeof AudioCtx !== 'function') return null;
            try {
                _ctx = new AudioCtx();
            } catch (e) {
                return null;
            }
        }
        if (_ctx && _ctx.state === 'suspended' && typeof _ctx.resume === 'function') {
            try {
                const res = _ctx.resume();
                if (res && typeof res.catch === 'function') {
                    res.catch(() => {});
                }
            } catch (e) {}
        }
        return _ctx;
    }

    function unlock() {
        if (!isEnabled()) return null;
        return ensureContext();
    }

    function playTone(ctx, freq, startOffset, duration, type, volume, endFreq) {
        if (!ctx || typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') {
            return;
        }
        try {
            const now = (typeof ctx.currentTime === 'number' ? ctx.currentTime : 0) + (startOffset || 0);
            const dur = Math.max(0.01, duration || 0.05);
            const vol = Math.max(0.0001, volume || 0.06);

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = type || 'square';
            osc.frequency.setValueAtTime(Math.max(1, freq || 440), now);
            if (typeof endFreq === 'number' && Number.isFinite(endFreq) && endFreq > 0 && endFreq !== freq) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + dur);
            }

            const attack = Math.min(0.006, dur * 0.2);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(vol, now + attack);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now);
            osc.stop(now + dur + 0.01);
        } catch (e) {}
    }

    function playTap() {
        if (!isEnabled()) return;
        const ctx = ensureContext();
        if (!ctx) return;
        playTone(ctx, 660, 0, 0.045, 'triangle', 0.06, 880);
    }

    function playCash() {
        if (!isEnabled()) return;
        const ctx = ensureContext();
        if (!ctx) return;
        playTone(ctx, 988, 0, 0.065, 'square', 0.07);
        playTone(ctx, 1319, 0.065, 0.095, 'triangle', 0.07);
    }

    function playPositive() {
        if (!isEnabled()) return;
        const ctx = ensureContext();
        if (!ctx) return;
        playTone(ctx, 523, 0, 0.06, 'triangle', 0.065);
        playTone(ctx, 659, 0.06, 0.06, 'triangle', 0.065);
        playTone(ctx, 784, 0.12, 0.06, 'square', 0.065);
    }

    function playNegative() {
        if (!isEnabled()) return;
        const ctx = ensureContext();
        if (!ctx) return;
        playTone(ctx, 320, 0, 0.22, 'sawtooth', 0.065, 140);
    }

    function playFanfare() {
        if (!isEnabled()) return;
        const ctx = ensureContext();
        if (!ctx) return;
        playTone(ctx, 523, 0, 0.075, 'square', 0.075);
        playTone(ctx, 659, 0.08, 0.075, 'square', 0.075);
        playTone(ctx, 784, 0.16, 0.075, 'square', 0.075);
        playTone(ctx, 1046, 0.24, 0.12, 'triangle', 0.075);
    }

    const api = {
        STORAGE_KEY,
        isEnabled,
        setEnabled,
        toggleEnabled,
        unlock,
        playTap,
        playCash,
        playPositive,
        playNegative,
        playFanfare
    };

    TM.sfx = api;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? (window.TabbozMobile = window.TabbozMobile || {}) : (global.TabbozMobile = global.TabbozMobile || {}));
