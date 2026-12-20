"""Build the video timeline and the final soundtrack (narration + original synthesized music bed).

Usage: python build_soundtrack.py <audio_dir> <build_dir>
Reads  <audio_dir>/timings.json and the beat WAVs written by generate_voice.py.
Writes <build_dir>/timeline.json  (scene and beat start times used by render_motion.mjs)
       <build_dir>/soundtrack.wav (narration mixed over music that ducks under the voice)
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy
import soundfile

INTRO_LEAD_SECONDS = 2.4          # logo animation plays before the first word
PAUSE_AFTER_BEAT_SECONDS = 0.45
PAUSE_AFTER_SCENE_SECONDS = 1.1
OUTRO_TAIL_SECONDS = 3.2          # logo hold + music fade after the last word
MUSIC_SAMPLE_RATE = 44100
MUSIC_TEMPO_BPM = 96

# Uplifting I–vi–IV–V(sus) progression in D, voiced as MIDI note numbers.
CHORD_PROGRESSION = [
    [50, 57, 64, 66, 69],   # D add9
    [47, 54, 57, 62, 66],   # Bm7
    [43, 50, 54, 59, 62],   # Gmaj7
    [45, 52, 57, 62, 64],   # Asus4
]


def midi_to_frequency(midi_note):
    return 440.0 * 2 ** ((midi_note - 69) / 12)


def build_timeline(beat_timings):
    scenes = []
    scene_start_seconds = 0.0
    scene_indexes = sorted({timing["scene"] for timing in beat_timings})

    for scene_index in scene_indexes:
        scene_beat_timings = [timing for timing in beat_timings if timing["scene"] == scene_index]
        cursor_seconds = INTRO_LEAD_SECONDS if scene_index == scene_indexes[0] else 0.0
        beats = []
        for beat_position, timing in enumerate(scene_beat_timings):
            beats.append({"start": round(cursor_seconds, 3), "duration": timing["duration"], "audio": timing["audio"]})
            is_last_beat = beat_position == len(scene_beat_timings) - 1
            cursor_seconds += timing["duration"] + (PAUSE_AFTER_SCENE_SECONDS if is_last_beat else PAUSE_AFTER_BEAT_SECONDS)
        if scene_index == scene_indexes[-1]:
            cursor_seconds += OUTRO_TAIL_SECONDS
        scenes.append({"start": round(scene_start_seconds, 3), "duration": round(cursor_seconds, 3), "beats": beats})
        scene_start_seconds += cursor_seconds

    return {"totalDuration": round(scene_start_seconds, 3), "scenes": scenes}


def build_narration_track(timeline, total_samples):
    narration = numpy.zeros(total_samples, dtype=numpy.float32)
    for scene in timeline["scenes"]:
        for beat in scene["beats"]:
            beat_samples, beat_sample_rate = soundfile.read(beat["audio"], dtype="float32")
            if beat_samples.ndim > 1:
                beat_samples = beat_samples.mean(axis=1)
            # Resample the TTS output (24 kHz) to the music rate with linear interpolation.
            resampled_length = int(len(beat_samples) * MUSIC_SAMPLE_RATE / beat_sample_rate)
            beat_samples = numpy.interp(
                numpy.linspace(0, len(beat_samples) - 1, resampled_length),
                numpy.arange(len(beat_samples)), beat_samples,
            ).astype(numpy.float32)
            start_sample = int((scene["start"] + beat["start"]) * MUSIC_SAMPLE_RATE)
            end_sample = min(start_sample + len(beat_samples), total_samples)
            narration[start_sample:end_sample] += beat_samples[: end_sample - start_sample]
    return narration


def soft_tone(frequency, sample_times, harmonic_weights=(1.0, 0.32, 0.12, 0.05)):
    tone = numpy.zeros_like(sample_times)
    for harmonic_number, weight in enumerate(harmonic_weights, start=1):
        tone += weight * numpy.sin(2 * numpy.pi * frequency * harmonic_number * sample_times)
    return tone


def lowpass_via_fft(signal, cutoff_hz):
    spectrum = numpy.fft.rfft(signal)
    frequencies = numpy.fft.rfftfreq(len(signal), 1 / MUSIC_SAMPLE_RATE)
    spectrum *= 1 / numpy.sqrt(1 + (frequencies / cutoff_hz) ** 4)
    return numpy.fft.irfft(spectrum, n=len(signal))


def add_reverb(signal, decay_seconds=1.6, wet_amount=0.28, seed=7):
    # Convolution with exponentially decaying noise gives a smooth, roomy tail.
    random_generator = numpy.random.default_rng(seed)
    impulse_length = int(decay_seconds * 1.8 * MUSIC_SAMPLE_RATE)
    impulse_times = numpy.arange(impulse_length) / MUSIC_SAMPLE_RATE
    impulse = random_generator.standard_normal(impulse_length) * numpy.exp(-impulse_times * 6.9 / decay_seconds)
    impulse = lowpass_via_fft(impulse, 3500)
    impulse /= numpy.sqrt(numpy.sum(impulse ** 2))
    fft_size = 1 << int(numpy.ceil(numpy.log2(len(signal) + impulse_length)))
    wet = numpy.fft.irfft(numpy.fft.rfft(signal, fft_size) * numpy.fft.rfft(impulse, fft_size), fft_size)[: len(signal)]
    return (1 - wet_amount) * signal + wet_amount * wet


def build_music_bed(total_samples):
    beat_seconds = 60 / MUSIC_TEMPO_BPM
    chord_seconds = beat_seconds * 8
    total_seconds = total_samples / MUSIC_SAMPLE_RATE
    pad = numpy.zeros(total_samples)
    arpeggio = numpy.zeros(total_samples)
    bass = numpy.zeros(total_samples)
    pulse = numpy.zeros(total_samples)

    chord_count = int(numpy.ceil(total_seconds / chord_seconds)) + 1
    for chord_number in range(chord_count):
        chord_notes = CHORD_PROGRESSION[chord_number % len(CHORD_PROGRESSION)]
        chord_start = chord_number * chord_seconds
        start_sample = int(chord_start * MUSIC_SAMPLE_RATE)
        # The pad overlaps the next chord by its release so chord changes blend.
        pad_length = min(int((chord_seconds + 1.6) * MUSIC_SAMPLE_RATE), total_samples - start_sample)
        if pad_length <= 0:
            break
        local_times = numpy.arange(pad_length) / MUSIC_SAMPLE_RATE
        pad_envelope = numpy.minimum(1, local_times / 1.4) * numpy.clip((chord_seconds + 1.6 - local_times) / 1.6, 0, 1)
        for midi_note in chord_notes:
            for detune in (-0.0018, 0.0018):
                pad[start_sample:start_sample + pad_length] += (
                    soft_tone(midi_to_frequency(midi_note) * (1 + detune), local_times) * pad_envelope * 0.06
                )

        root_frequency = midi_to_frequency(chord_notes[0] - 12)
        bass[start_sample:start_sample + pad_length] += numpy.sin(2 * numpy.pi * root_frequency * local_times) * pad_envelope * 0.22

        # Eighth-note pluck arpeggio over the upper chord tones, one octave up.
        arpeggio_pitches = [note + 12 for note in chord_notes[2:]] + [chord_notes[3] + 24]
        for step in range(16):
            note_start = start_sample + int(step * beat_seconds / 2 * MUSIC_SAMPLE_RATE)
            note_length = min(int(0.9 * MUSIC_SAMPLE_RATE), total_samples - note_start)
            if note_length <= 0:
                continue
            note_times = numpy.arange(note_length) / MUSIC_SAMPLE_RATE
            pitch = midi_to_frequency(arpeggio_pitches[[0, 1, 2, 3, 2, 1, 0, 1][step % 8]])
            pluck = soft_tone(pitch, note_times, (1.0, 0.2, 0.06)) * numpy.exp(-note_times / 0.22)
            arpeggio[note_start:note_start + note_length] += pluck * (0.075 if step % 2 == 0 else 0.05)

    # Soft four-on-the-floor pulse: a short pitch-swept sine "kick" on every beat.
    kick_length = int(0.32 * MUSIC_SAMPLE_RATE)
    kick_times = numpy.arange(kick_length) / MUSIC_SAMPLE_RATE
    kick_phase = 2 * numpy.pi * numpy.cumsum(45 + 75 * numpy.exp(-kick_times / 0.035)) / MUSIC_SAMPLE_RATE
    kick = numpy.sin(kick_phase) * numpy.exp(-kick_times / 0.11) * 0.28
    beat_number = 0
    while True:
        kick_start = int(beat_number * beat_seconds * MUSIC_SAMPLE_RATE)
        if kick_start >= total_samples:
            break
        kick_end = min(kick_start + kick_length, total_samples)
        pulse[kick_start:kick_end] += kick[: kick_end - kick_start]
        beat_number += 1

    # Gentle "pumping" on the pad and bass, synced to the pulse, for a modern feel.
    sample_times = numpy.arange(total_samples) / MUSIC_SAMPLE_RATE
    beat_phase = (sample_times % beat_seconds) / beat_seconds
    pump = 0.72 + 0.28 * numpy.minimum(1, beat_phase / 0.45)

    # The pulse and arpeggio enter after the logo intro, the pulse drops out for the outro.
    rhythm_entry = numpy.clip((sample_times - 2.4) / 1.5, 0, 1)
    rhythm_exit = numpy.clip((total_seconds - 4.0 - sample_times) / 1.5, 0, 1)

    music = lowpass_via_fft(pad * pump, 1800) + bass * pump + arpeggio * rhythm_entry + pulse * rhythm_entry * rhythm_exit
    music = add_reverb(music)

    fade_in = numpy.clip(sample_times / 1.5, 0, 1)
    fade_out = numpy.clip((total_seconds - sample_times) / 3.0, 0, 1)
    music *= fade_in * fade_out
    return (music / numpy.max(numpy.abs(music)) * 0.5).astype(numpy.float32)


def main():
    audio_directory = Path(sys.argv[1])
    build_directory = Path(sys.argv[2])
    build_directory.mkdir(parents=True, exist_ok=True)

    beat_timings = json.loads((audio_directory / "timings.json").read_text())
    timeline = build_timeline(beat_timings)
    (build_directory / "timeline.json").write_text(json.dumps(timeline, indent=2))

    total_samples = int(timeline["totalDuration"] * MUSIC_SAMPLE_RATE)
    narration_path = build_directory / "narration.wav"
    music_path = build_directory / "music.wav"
    soundfile.write(narration_path, build_narration_track(timeline, total_samples), MUSIC_SAMPLE_RATE)
    soundfile.write(music_path, build_music_bed(total_samples), MUSIC_SAMPLE_RATE)

    # Music sits about 18 dB under the voice and ducks further whenever someone speaks.
    mix_filter = (
        "[0:a]asplit=2[voice][voicekey];"
        "[1:a]volume=0.32[musicraw];"
        "[musicraw][voicekey]sidechaincompress=threshold=0.015:ratio=6:attack=40:release=600[musicducked];"
        "[voice][musicducked]amix=inputs=2:weights=1 1:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=9[out]"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(narration_path), "-i", str(music_path),
         "-filter_complex", mix_filter, "-map", "[out]", "-ar", "48000", str(build_directory / "soundtrack.wav")],
        check=True,
    )
    print(f"Timeline: {timeline['totalDuration']:.1f}s across {len(timeline['scenes'])} scenes")


if __name__ == "__main__":
    main()
