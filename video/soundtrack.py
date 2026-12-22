# Generated soundtrack for the Loc & Key demo video (no outside samples).
# Usage: python3 soundtrack.py events.json music.wav
import sys, json, wave
import numpy as np
SR = 48000
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
def soundtrack(total, events):
    N = int(total * SR) + SR; t = np.arange(N) / SR; mix = np.zeros(N)
    bpm = 92; beat = 60 / bpm; bar = beat * 4
    chords = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 66]]  # Am7 Fmaj7 Cmaj7 G(maj7-ish)
    roots = [45, 41, 36, 43]
    clen = bar * 2
    # pad
    for ci in range(int(total / clen) + 2):
        ch = chords[ci % 4]; s0 = ci * clen; i0 = int(s0 * SR); n = int((clen + 1.5) * SR)
        if i0 >= N: break
        n = min(n, N - i0); tt = np.arange(n) / SR
        env = np.minimum(1, tt / 0.9) * np.minimum(1, np.maximum(0, (clen + 1.5 - tt) / 1.5))
        sig = np.zeros(n)
        for note in ch:
            f = midi(note)
            for det in (-0.0018, 0.0018):
                for h, a in ((1, 1.0), (2, 0.35), (3, 0.12), (4, 0.05)):
                    sig += a * np.sin(2 * np.pi * f * (1 + det) * h * tt + h)
        lfo = 0.85 + 0.15 * np.sin(2 * np.pi * 0.2 * (tt + s0))
        mix[i0:i0 + n] += sig * env * lfo * 0.018
    # bass, kick, hats, arp
    nbeats = int(total / beat) + 1
    kick_len = int(0.35 * SR); kt = np.arange(kick_len) / SR
    kick = np.sin(2 * np.pi * (45 * kt + (120 - 45) * 0.04 * (1 - np.exp(-kt / 0.04)))) * np.exp(-kt / 0.12)
    rng = np.random.default_rng(7)
    hat_len = int(0.05 * SR); hn = np.diff(rng.standard_normal(hat_len + 1)); hat = hn * np.exp(-np.arange(hat_len) / SR / 0.012)
    pl = int(0.5 * SR); pt = np.arange(pl) / SR
    for b in range(nbeats):
        st = b * beat; i0 = int(st * SR)
        if i0 + pl >= N: break
        ci = int(st // clen) % 4
        drums = 1.0 if 6.5 < st < total - 6 else 0.0
        if b % 2 == 0:
            f = midi(roots[ci]); bl = min(int(beat * 1.8 * SR), N - i0); btt = np.arange(bl) / SR
            mix[i0:i0 + bl] += (np.sin(2 * np.pi * f * btt) + 0.25 * np.sin(4 * np.pi * f * btt)) * np.exp(-btt / 0.6) * np.minimum(1, btt / 0.01) * 0.10
            mix[i0:i0 + kick_len] += kick * 0.30 * drums
        for half in (0.5,):
            j = int((st + beat * half) * SR)
            if j + hat_len < N: mix[j:j + hat_len] += hat * 0.035 * drums
        if 33 < st < total - 8:
            for e in range(2):
                j = int((st + e * beat / 2) * SR)
                note = chords[ci][(b * 2 + e) % 4] + 12
                f = midi(note)
                mix[j:j + pl] += (np.sin(2 * np.pi * f * pt) + 0.2 * np.sin(4 * np.pi * f * pt)) * np.exp(-pt / 0.18) * np.minimum(1, pt / 0.004) * 0.028
    # sound effects
    for kind, at in events:
        i0 = int(at * SR)
        if kind == 'whoosh':
            n = int(0.7 * SR); x = rng.standard_normal(n); kern = np.ones(40) / 40; x = np.convolve(x, kern, 'same')
            tt = np.arange(n) / SR; env = np.sin(np.pi * np.clip(tt / 0.7, 0, 1)) ** 2
            i0 = max(0, i0 - n // 2); mix[i0:i0 + n] += (x * env * 0.12)[:N - i0]
        elif kind == 'error':
            for k2, nt in enumerate((57, 53)):
                j = i0 + int(k2 * 0.16 * SR); n = int(0.28 * SR); tt = np.arange(n) / SR; f = midi(nt)
                s = np.sign(np.sin(2 * np.pi * f * tt)) * 0.3 + np.sin(2 * np.pi * f * tt)
                mix[j:j + n] += s * np.exp(-tt / 0.1) * np.minimum(1, tt / 0.005) * 0.09
        elif kind == 'ok':
            for k2, nt in enumerate((84, 88, 91)):
                j = i0 + int(k2 * 0.09 * SR); n = int(1.2 * SR); tt = np.arange(n) / SR; f = midi(nt)
                mix[j:j + n] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2.01 * f * tt)) * np.exp(-tt / 0.35) * 0.06
        elif kind == 'tick':
            n = int(0.08 * SR); tt = np.arange(n) / SR
            mix[i0:i0 + n] += np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt / 0.015) * 0.05
    mix = mix[:int(total * SR)]
    fade = int(4 * SR); mix[-fade:] *= np.linspace(1, 0, fade); mix[:int(0.5 * SR)] *= np.linspace(0, 1, int(0.5 * SR))
    mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.85
    stereo = np.stack([mix, np.roll(mix, 240) * 0.98], 1)
    return (stereo * 32767).astype(np.int16)


if __name__ == '__main__':
    spec = json.load(open(sys.argv[1]))
    a = soundtrack(spec['total'], [tuple(e) for e in spec['events']])
    with wave.open(sys.argv[2], 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(a.tobytes())
