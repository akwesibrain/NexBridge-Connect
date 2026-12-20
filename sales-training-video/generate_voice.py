"""Generate one narration WAV per beat of script.json using the Kokoro TTS model.

Usage: python generate_voice.py <kokoro_model_dir> <output_dir>
Writes <output_dir>/beat_<scene>_<beat>.wav and <output_dir>/timings.json.
"""

import json
import sys
from pathlib import Path

import soundfile
from kokoro_onnx import Kokoro

SCRIPT_PATH = Path(__file__).parent / "script.json"


def main():
    kokoro_model_directory = Path(sys.argv[1])
    audio_output_directory = Path(sys.argv[2])
    audio_output_directory.mkdir(parents=True, exist_ok=True)

    video_script = json.loads(SCRIPT_PATH.read_text())
    speech_engine = Kokoro(
        str(kokoro_model_directory / "kokoro-v1.0.onnx"),
        str(kokoro_model_directory / "voices-v1.0.bin"),
    )

    beat_timings = []
    for scene_index, scene in enumerate(video_script["scenes"]):
        for beat_index, beat in enumerate(scene["beats"]):
            audio_samples, sample_rate = speech_engine.create(
                beat["say"],
                voice=video_script["voice"],
                speed=video_script["speechSpeed"],
                lang="en-us",
            )
            beat_audio_path = audio_output_directory / f"beat_{scene_index:02d}_{beat_index:02d}.wav"
            soundfile.write(beat_audio_path, audio_samples, sample_rate)

            spoken_duration_seconds = len(audio_samples) / sample_rate
            beat_timings.append({
                "scene": scene_index,
                "beat": beat_index,
                "audio": str(beat_audio_path),
                "duration": round(spoken_duration_seconds, 3),
            })
            print(f"scene {scene_index} beat {beat_index}: {spoken_duration_seconds:.2f}s")

    (audio_output_directory / "timings.json").write_text(json.dumps(beat_timings, indent=2))
    total_seconds = sum(timing["duration"] for timing in beat_timings)
    print(f"Total narration: {total_seconds:.1f}s")


if __name__ == "__main__":
    main()
