"""Original 20-second, 120 BPM music bed for the teaser (reuses the synth helpers from build_soundtrack.py).

Usage: python teaser_music.py <output.wav>
Arrangement (1 bar = 2 s): hit + full groove from 0 s, lift with open hats from 12 s,
final hit on the call to action at 16 s, then a held chord that fades out by 20 s.
"""

import sys
from pathlib import Path

import numpy
import soundfile

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from build_soundtrack import (  # noqa: E402
    CHORD_PROGRESSION, MUSIC_SAMPLE_RATE, add_reverb, lowpass_via_fft, midi_to_frequency, soft_tone,
)

TEMPO_BPM = 120
TOTAL_SECONDS = 20.0
CALL_TO_ACTION_SECONDS = 16.0
LIFT_SECONDS = 12.0


def place(track, sound, start_seconds, gain=1.0):
    start_sample = int(start_seconds * MUSIC_SAMPLE_RATE)
    end_sample = min(start_sample + len(sound), len(track))
    if start_sample < end_sample:
        track[start_sample:end_sample] += sound[: end_sample - start_sample] * gain


def make_kick():
    kick_times = numpy.arange(int(0.35 * MUSIC_SAMPLE_RATE)) / MUSIC_SAMPLE_RATE
    phase = 2 * numpy.pi * numpy.cumsum(48 + 110 * numpy.exp(-kick_times / 0.03)) / MUSIC_SAMPLE_RATE
    return numpy.sin(phase) * numpy.exp(-kick_times / 0.12)


def make_noise_burst(length_seconds, decay_seconds, cutoff_hz, seed):
    noise = numpy.random.default_rng(seed).standard_normal(int(length_seconds * MUSIC_SAMPLE_RATE))
    noise = noise - lowpass_via_fft(noise, cutoff_hz)  # keep the bright part
    burst_times = numpy.arange(len(noise)) / MUSIC_SAMPLE_RATE
    return noise * numpy.exp(-burst_times / decay_seconds)


def main():
    total_samples = int(TOTAL_SECONDS * MUSIC_SAMPLE_RATE)
    beat_seconds = 60 / TEMPO_BPM
    bar_seconds = beat_seconds * 4
    sample_times = numpy.arange(total_samples) / MUSIC_SAMPLE_RATE
    pad = numpy.zeros(total_samples)
    bass = numpy.zeros(total_samples)
    arpeggio = numpy.zeros(total_samples)
    drums = numpy.zeros(total_samples)

    for bar_number in range(int(TOTAL_SECONDS / bar_seconds)):
        bar_start = bar_number * bar_seconds
        is_final_chord = bar_start >= CALL_TO_ACTION_SECONDS
        chord_notes = CHORD_PROGRESSION[0] if is_final_chord else CHORD_PROGRESSION[bar_number % 4]
        chord_length = (TOTAL_SECONDS - bar_start) if is_final_chord else bar_seconds + 0.6
        chord_times = numpy.arange(int(chord_length * MUSIC_SAMPLE_RATE)) / MUSIC_SAMPLE_RATE
        chord_envelope = numpy.minimum(1, chord_times / 0.25) * numpy.clip((chord_length - chord_times) / 0.6, 0, 1)
        for midi_note in chord_notes:
            for detune in (-0.002, 0.002):
                place(pad, soft_tone(midi_to_frequency(midi_note) * (1 + detune), chord_times) * chord_envelope, bar_start, 0.05)
        place(bass, numpy.sin(2 * numpy.pi * midi_to_frequency(chord_notes[0] - 12) * chord_times) * chord_envelope, bar_start, 0.25)
        if is_final_chord:
            break

        arpeggio_pitches = [note + 12 for note in chord_notes[2:]] + [chord_notes[3] + 24]
        for step in range(8):
            note_times = numpy.arange(int(0.5 * MUSIC_SAMPLE_RATE)) / MUSIC_SAMPLE_RATE
            pitch = midi_to_frequency(arpeggio_pitches[[0, 1, 2, 3, 2, 1, 3, 2][step]])
            pluck = soft_tone(pitch, note_times, (1.0, 0.25, 0.08)) * numpy.exp(-note_times / 0.16)
            place(arpeggio, pluck, bar_start + step * beat_seconds / 2, 0.08 if step % 2 == 0 else 0.055)

    kick = make_kick()
    closed_hat = make_noise_burst(0.08, 0.018, 7000, seed=1)
    open_hat = make_noise_burst(0.3, 0.09, 6000, seed=2)
    crash = make_noise_burst(2.5, 0.7, 3500, seed=3)
    beat_count = int(CALL_TO_ACTION_SECONDS / beat_seconds)
    for beat_number in range(beat_count):
        beat_time = beat_number * beat_seconds
        place(drums, kick, beat_time, 0.55)
        offbeat_hat = open_hat if beat_time >= LIFT_SECONDS else closed_hat
        place(drums, offbeat_hat, beat_time + beat_seconds / 2, 0.10 if beat_time >= LIFT_SECONDS else 0.07)
    for hit_seconds in (0.0, CALL_TO_ACTION_SECONDS):
        place(drums, kick, hit_seconds, 0.75)
        place(drums, crash, hit_seconds, 0.14)

    pump = 0.7 + 0.3 * numpy.minimum(1, ((sample_times % beat_seconds) / beat_seconds) / 0.4)
    pump[sample_times >= CALL_TO_ACTION_SECONDS] = 1.0
    music = add_reverb(lowpass_via_fft(pad * pump, 2200) + bass * pump + arpeggio, decay_seconds=1.3, wet_amount=0.25) + drums
    music *= numpy.clip((TOTAL_SECONDS - sample_times) / 1.0, 0, 1)
    music = music / numpy.max(numpy.abs(music)) * 0.89
    soundfile.write(sys.argv[1], numpy.stack([music, music], axis=1).astype(numpy.float32), MUSIC_SAMPLE_RATE)
    print(f"Wrote {sys.argv[1]} ({TOTAL_SECONDS}s at {TEMPO_BPM} BPM)")


if __name__ == "__main__":
    main()
