"""Join the frames and the sound into one MP4 with ffmpeg.
Usage: python scripts/encode.py frames mix.wav video.mp4"""
import subprocess, sys

frames, audio, output = sys.argv[1:4]
subprocess.run([
    "ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", f"{frames}/f%05d.jpg", "-i", audio,
    "-vf", "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "slow", "-crf", "17",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", output], check=True)
print("saved", output)
