"""Combine the beat slides and narration into one MP4 with cross-fades between slides.

Usage: python assemble_video.py <build_dir> <output_mp4> [slides_folder_name]
Expects <build_dir>/<slides_folder_name>/beat_SS_BB.png (folder defaults to "slides") and <build_dir>/audio/{beat_SS_BB.wav, timings.json}.
"""

import json
import subprocess
import sys
from pathlib import Path

CROSSFADE_SECONDS = 0.4
PAUSE_AFTER_BEAT_SECONDS = 0.45
PAUSE_AFTER_SCENE_SECONDS = 1.0
LEAD_IN_SECONDS = 0.6
FRAMES_PER_SECOND = 30


def main():
    build_directory = Path(sys.argv[1])
    output_video_path = Path(sys.argv[2])
    slides_folder_name = sys.argv[3] if len(sys.argv) > 3 else "slides"
    beat_timings = json.loads((build_directory / "audio" / "timings.json").read_text())

    # Each beat occupies a "segment": its speech plus a pause (longer at the end of a scene).
    segments = []
    for timing_index, timing in enumerate(beat_timings):
        is_last_beat_of_scene = (
            timing_index == len(beat_timings) - 1
            or beat_timings[timing_index + 1]["scene"] != timing["scene"]
        )
        pause_seconds = PAUSE_AFTER_SCENE_SECONDS if is_last_beat_of_scene else PAUSE_AFTER_BEAT_SECONDS
        lead_in_seconds = LEAD_IN_SECONDS if timing_index == 0 else 0.0
        segments.append({
            "slide": build_directory / slides_folder_name / f"beat_{timing['scene']:02d}_{timing['beat']:02d}.png",
            "audio": Path(timing["audio"]),
            "lead_in": lead_in_seconds,
            "length": lead_in_seconds + timing["duration"] + pause_seconds,
        })

    ffmpeg_inputs = []
    filter_parts = []
    last_segment_index = len(segments) - 1

    # Video inputs: every clip except the last is stretched by the cross-fade length,
    # so the cross-fade overlap is absorbed and each slide change stays aligned with its audio.
    for segment_index, segment in enumerate(segments):
        clip_seconds = segment["length"] + (0 if segment_index == last_segment_index else CROSSFADE_SECONDS)
        ffmpeg_inputs += ["-loop", "1", "-framerate", str(FRAMES_PER_SECOND), "-t", f"{clip_seconds:.3f}", "-i", str(segment["slide"])]

    for segment in segments:
        ffmpeg_inputs += ["-i", str(segment["audio"])]

    for segment_index in range(len(segments)):
        filter_parts.append(f"[{segment_index}:v]format=yuv420p,setsar=1[v{segment_index}]")

    previous_label = "v0"
    elapsed_seconds = 0.0
    for segment_index in range(1, len(segments)):
        elapsed_seconds += segments[segment_index - 1]["length"]
        output_label = f"x{segment_index}"
        filter_parts.append(
            f"[{previous_label}][v{segment_index}]xfade=transition=fade:duration={CROSSFADE_SECONDS}:offset={elapsed_seconds:.3f}[{output_label}]"
        )
        previous_label = output_label
    filter_parts.append(f"[{previous_label}]fade=t=in:st=0:d=0.6,fade=t=out:st={elapsed_seconds + segments[-1]['length'] - 1.0:.3f}:d=1.0[videoout]")

    audio_labels = []
    for segment_index, segment in enumerate(segments):
        audio_input_index = len(segments) + segment_index
        lead_in_milliseconds = int(segment["lead_in"] * 1000)
        filter_parts.append(
            f"[{audio_input_index}:a]aresample=48000,adelay={lead_in_milliseconds}:all=1,"
            f"apad=whole_dur={segment['length']:.3f}[a{segment_index}]"
        )
        audio_labels.append(f"[a{segment_index}]")
    filter_parts.append(f"{''.join(audio_labels)}concat=n={len(segments)}:v=0:a=1,loudnorm=I=-16:TP=-1.5[audioout]")

    filter_script_path = build_directory / "filter_graph.txt"
    filter_script_path.write_text(";\n".join(filter_parts))

    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *ffmpeg_inputs,
         "-filter_complex_script", str(filter_script_path),
         "-map", "[videoout]", "-map", "[audioout]",
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-r", str(FRAMES_PER_SECOND),
         "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(output_video_path)],
        check=True,
    )
    print(f"Wrote {output_video_path} ({sum(segment['length'] for segment in segments):.1f}s)")


if __name__ == "__main__":
    main()
