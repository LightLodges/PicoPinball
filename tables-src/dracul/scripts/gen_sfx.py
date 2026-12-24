"""Generate layered mechanical pinball & medieval atmospheric WAV SFX."""
import os
import wave
import numpy as np

SR = 44100
OUT_DIR = "assets/audio"
os.makedirs(OUT_DIR, exist_ok=True)


def save_wav(name: str, data: np.ndarray):
    data = np.asarray(data, dtype=np.float32)
    peak = np.max(np.abs(data)) + 1e-9
    if peak > 0.95:
        data = data * (0.92 / peak)
    pcm = np.clip(data * 32767.0, -32768, 32767).astype(np.int16)
    path = os.path.join(OUT_DIR, name)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"Wrote {path} ({len(data)/SR:.2f}s)")


def noise(n: int, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    return rng.uniform(-1.0, 1.0, n).astype(np.float32)


def lowpass(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    rc = 1.0 / (2.0 * np.pi * cutoff_hz)
    dt = 1.0 / SR
    alpha = dt / (rc + dt)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha * (x[i] - acc)
        y[i] = acc
    return y


def gen_flipper():
    dur = 0.12
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Solenoid thump + crisp wooden/plastic clack
    thump = np.sin(2 * np.pi * (140 * np.exp(-t * 28) + 55) * t) * np.exp(-t * 36)
    clack = lowpass(noise(len(t), 1), 3200) * np.exp(-t * 65) * 0.85
    metal = np.sin(2 * np.pi * 1150 * t) * np.exp(-t * 55) * 0.25
    save_wav("sfx_flipper.wav", thump * 0.75 + clack * 0.65 + metal)


def gen_bumper():
    dur = 0.22
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Punchy solenoid pop + brass bell ping
    pop = np.sin(2 * np.pi * (240 * np.exp(-t * 35) + 75) * t) * np.exp(-t * 28)
    snap = lowpass(noise(len(t), 2), 4500) * np.exp(-t * 55) * 0.7
    bell = (
        0.5 * np.sin(2 * np.pi * 740 * t) * np.exp(-t * 14)
        + 0.35 * np.sin(2 * np.pi * 1110 * t) * np.exp(-t * 18)
        + 0.2 * np.sin(2 * np.pi * 1480 * t) * np.exp(-t * 22)
    )
    save_wav("sfx_bumper.wav", pop * 0.85 + snap * 0.55 + bell * 0.45)


def gen_slingshot():
    dur = 0.16
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    kick = np.sin(2 * np.pi * (280 * np.exp(-t * 40) + 90) * t) * np.exp(-t * 30)
    rubber = np.sin(2 * np.pi * 420 * t) * np.exp(-t * 32) * 0.4
    snap = lowpass(noise(len(t), 3), 3800) * np.exp(-t * 50) * 0.7
    save_wav("sfx_slingshot.wav", kick * 0.75 + rubber + snap * 0.55)


def gen_ramp():
    dur = 0.65
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Rising medieval harp/chime arpeggio + wooden roll whoosh
    whoosh = lowpass(noise(len(t), 4), 1200) * np.sin(np.pi * t / dur) * 0.3
    notes = [440.0, 523.25, 659.25, 880.0]
    chime = np.zeros_like(t)
    for idx, freq in enumerate(notes):
        start = idx * 0.10
        mask = t >= start
        dt = np.maximum(0.0, t - start)
        env = np.where(mask, np.exp(-dt * 8.5), 0.0)
        chime += (np.sin(2 * np.pi * freq * dt) + 0.35 * np.sin(2 * np.pi * freq * 2 * dt)) * env * 0.32
    save_wav("sfx_ramp.wav", whoosh + chime)


def gen_plunger():
    dur = 0.32
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Spring twang + steel ball strike
    spring = np.sin(2 * np.pi * (180 + 220 * t) * t) * np.exp(-t * 12) * 0.5
    strike = np.sin(2 * np.pi * 1650 * t) * np.exp(-t * 42) * 0.45
    thump = np.sin(2 * np.pi * 110 * t) * np.exp(-t * 20) * 0.6
    rattle = lowpass(noise(len(t), 5), 2500) * np.exp(-t * 25) * 0.4
    save_wav("sfx_plunger.wav", spring + strike + thump + rattle)


def gen_thunder():
    dur = 2.1
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    raw = noise(len(t), 6)
    crack = lowpass(raw, 4200) * np.exp(-t * 14.0) * 0.9
    rumble = lowpass(lowpass(noise(len(t), 7), 220), 160) * (
        0.75 * np.exp(-t * 1.4) + 0.35 * np.exp(-((t - 0.55) ** 2) / 0.12)
    )
    sub = np.sin(2 * np.pi * (48 + 12 * np.sin(2 * np.pi * 2.1 * t)) * t) * np.exp(-t * 1.5) * 0.45
    save_wav("sfx_thunder.wav", crack * 0.75 + rumble * 1.6 + sub * 0.5)


def gen_amulet():
    dur = 0.75
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Shimmering silver harmonic chord
    freqs = [587.33, 880.0, 1174.66, 1760.0, 2349.32]
    sig = np.zeros_like(t)
    for i, f in enumerate(freqs):
        env = np.exp(-t * (4.0 + i * 0.8)) * (1.0 - np.exp(-t * 60))
        sig += np.sin(2 * np.pi * f * t + 0.15 * np.sin(2 * np.pi * 6.0 * t)) * env * (0.3 / (1 + i * 0.35))
    save_wav("sfx_amulet.wav", sig)


def gen_raven():
    dur = 0.55
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Wing flap whoosh + stylized raspy raven caw
    flap = lowpass(noise(len(t), 8), 900) * np.exp(-((t - 0.10) ** 2) / 0.008) * 0.65
    caw_t = np.maximum(0.0, t - 0.14)
    caw_env = np.where((t >= 0.14) & (t <= 0.48), np.sin(np.pi * (t - 0.14) / 0.34), 0.0)
    f0 = 360.0 - 95.0 * (caw_t / 0.34)
    # Sawtooth-like raspy formant
    phase = 2 * np.pi * np.cumsum(f0) / SR
    rasp = np.tanh(2.4 * (np.sin(phase) + 0.5 * np.sin(2 * phase) + 0.35 * np.sin(3 * phase)))
    caw = lowpass(rasp, 1900) * caw_env * 0.55
    save_wav("sfx_raven.wav", flap + caw)


def gen_cave():
    dur = 0.8
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Stone scoop thud + eerie minor cave resonance
    thud = np.sin(2 * np.pi * (120 * np.exp(-t * 18) + 45) * t) * np.exp(-t * 16) * 0.8
    chord = (
        np.sin(2 * np.pi * 220.0 * t)
        + 0.7 * np.sin(2 * np.pi * 261.63 * t)
        + 0.6 * np.sin(2 * np.pi * 329.63 * t)
        + 0.4 * np.sin(2 * np.pi * 440.0 * t)
    ) * np.exp(-t * 3.8) * (1.0 - np.exp(-t * 18)) * 0.25
    save_wav("sfx_cave.wav", thud + chord)


def gen_target():
    dur = 0.18
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    wood = np.sin(2 * np.pi * 480 * t) * np.exp(-t * 36) * 0.55
    coin = (np.sin(2 * np.pi * 2093 * t) + 0.5 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-t * 22) * 0.35
    hit = lowpass(noise(len(t), 9), 3400) * np.exp(-t * 60) * 0.5
    save_wav("sfx_target.wav", wood + coin + hit)


def gen_drain():
    dur = 0.85
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Ominous descending medieval tower bell
    b1 = (np.sin(2 * np.pi * 196 * t) + 0.45 * np.sin(2 * np.pi * 293.66 * t)) * np.exp(-t * 3.2) * 0.5
    t2 = np.maximum(0.0, t - 0.22)
    b2 = np.where(t >= 0.22, (np.sin(2 * np.pi * 146.83 * t2) + 0.45 * np.sin(2 * np.pi * 220 * t2)) * np.exp(-t2 * 3.0), 0.0) * 0.55
    save_wav("sfx_drain.wav", b1 + b2)


def gen_brasov_bumper():
    """Clinking medieval silver coin + heavy Gutenberg stamping press thud."""
    dur = 0.28
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Heavy stamping press wooden/iron thump
    stamp = np.sin(2 * np.pi * (155 * np.exp(-t * 30) + 52) * t) * np.exp(-t * 24) * 0.85
    wood_clack = lowpass(noise(len(t), 11), 2400) * np.exp(-t * 52) * 0.65
    # Crisp clinking coin shimmer (delayed 18ms)
    tc = np.maximum(0.0, t - 0.018)
    mask = t >= 0.018
    coin = np.where(
        mask,
        (
            0.55 * np.sin(2 * np.pi * 2637.0 * tc) * np.exp(-tc * 16)
            + 0.40 * np.sin(2 * np.pi * 3951.0 * tc) * np.exp(-tc * 20)
            + 0.25 * np.sin(2 * np.pi * 5274.0 * tc) * np.exp(-tc * 26)
        ),
        0.0,
    )
    save_wav("sfx_brasov_bumper.wav", stamp + wood_clack + coin * 0.72)


def gen_war_drums_chains():
    """Thunderous medieval war drums and shattering iron chains."""
    dur = 2.2
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    sig = np.zeros_like(t)
    # Three booming war drum strikes
    for idx, start in enumerate([0.0, 0.38, 0.76, 1.18]):
        dt = np.maximum(0.0, t - start)
        mask = t >= start
        amp = 0.95 if idx in (0, 3) else 0.78
        f_drum = 88.0 * np.exp(-dt * 12.0) + 42.0
        drum = np.where(mask, np.sin(2 * np.pi * f_drum * dt) * np.exp(-dt * 4.2) * amp, 0.0)
        skin = np.where(mask, lowpass(noise(len(t), 20 + idx), 420) * np.exp(-dt * 14.0) * 0.55, 0.0)
        sig += drum + skin
    # Shattering iron chains burst around 0.45s - 1.5s
    tc = np.maximum(0.0, t - 0.42)
    cmask = t >= 0.42
    chain_noise = lowpass(noise(len(t), 31), 5800) - lowpass(noise(len(t), 31), 1600)
    clinks = (
        np.sin(2 * np.pi * 1840 * tc) * np.exp(-tc * 7.5)
        + 0.7 * np.sin(2 * np.pi * 2710 * tc) * np.exp(-tc * 9.0)
        + 0.5 * np.sin(2 * np.pi * 3620 * tc) * np.exp(-tc * 11.0)
    )
    # Staccato rattling envelope for links hitting stone
    rattle_env = np.where(
        cmask,
        np.exp(-tc * 2.4) * (0.55 + 0.45 * np.abs(np.sin(2 * np.pi * 14.0 * tc))),
        0.0,
    )
    sig += (chain_noise * 0.75 + clinks * 0.45) * rattle_env
    save_wav("sfx_war_drums_chains.wav", sig)


def gen_wizard_library():
    """Scratching fountain pen, ticking Victorian clock, and howling Carpathian wind."""
    dur = 3.2
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Howling wind (band-limited sweeping noise)
    raw_wind = noise(len(t), 41)
    wind_low = lowpass(raw_wind, 520) - lowpass(raw_wind, 140)
    wind_whistle = np.sin(2 * np.pi * (290 + 85 * np.sin(2 * np.pi * 0.45 * t)) * t) * 0.08
    wind_env = np.sin(np.pi * t / dur) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.7 * t))
    wind = (wind_low * 0.75 + wind_whistle) * wind_env

    # Rhythmic Victorian grandfather clock ticks every 0.5s
    clock = np.zeros_like(t)
    for k in range(6):
        start = 0.2 + k * 0.5
        dt = np.maximum(0.0, t - start)
        mask = t >= start
        pitch = 1480.0 if k % 2 == 0 else 1180.0
        tick = np.where(
            mask,
            (np.sin(2 * np.pi * pitch * dt) * 0.5 + lowpass(noise(len(t), 50 + k), 3200) * 0.5)
            * np.exp(-dt * 75.0),
            0.0,
        )
        clock += tick * 0.7

    # Scratching fountain pen strokes across parchment
    pen = np.zeros_like(t)
    for idx, (s0, s1) in enumerate([(0.35, 0.78), (1.05, 1.55), (1.85, 2.35)]):
        mask = (t >= s0) & (t <= s1)
        u = np.clip((t - s0) / max(1e-5, s1 - s0), 0.0, 1.0)
        scratch = (lowpass(noise(len(t), 60 + idx), 4600) - lowpass(noise(len(t), 60 + idx), 1900))
        pen += np.where(mask, scratch * np.sin(np.pi * u) * 0.55, 0.0)

    save_wav("sfx_wizard_library.wav", wind + clock + pen)


def gen_press_slam():
    """Heavy wooden printing press slamming shut."""
    dur = 0.95
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Initial wooden lever creak (0.0 - 0.14s)
    creak_mask = t < 0.15
    creak = np.where(
        creak_mask,
        np.sin(2 * np.pi * (190 - 40 * t / 0.15) * t) * np.sin(np.pi * t / 0.15) * 0.25,
        0.0,
    )
    # Heavy oak platen slam at 0.14s
    ts = np.maximum(0.0, t - 0.14)
    smask = t >= 0.14
    sub_thud = np.where(
        smask,
        np.sin(2 * np.pi * (95 * np.exp(-ts * 18) + 38) * ts) * np.exp(-ts * 7.5) * 1.0,
        0.0,
    )
    wood_crack = np.where(
        smask,
        lowpass(noise(len(t), 71), 1900) * np.exp(-ts * 24.0) * 0.9,
        0.0,
    )
    iron_latch = np.where(
        t >= 0.20,
        (
            np.sin(2 * np.pi * 1320 * np.maximum(0.0, t - 0.20))
            + 0.6 * np.sin(2 * np.pi * 2140 * np.maximum(0.0, t - 0.20))
        )
        * np.exp(-np.maximum(0.0, t - 0.20) * 28.0)
        * 0.35,
        0.0,
    )
    save_wav("sfx_press_slam.wav", creak + sub_thud + wood_crack + iron_latch)


if __name__ == "__main__":
    gen_brasov_bumper()
    gen_war_drums_chains()
    gen_wizard_library()
    gen_press_slam()

