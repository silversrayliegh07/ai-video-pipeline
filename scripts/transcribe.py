"""Get the start and end time of every word in a voiceover.
Usage: python scripts/transcribe.py voiceover.wav   -> words.json"""
import json, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

model = WhisperModel("small.en", device="cpu", compute_type="int8")
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                     capture_output=True, check=True).stdout
segments, _ = model.transcribe(np.frombuffer(raw, np.float32), word_timestamps=True, beam_size=5)
words = [[round(w.start, 2), round(w.end, 2), w.word.strip()] for s in segments for w in s.words]
json.dump(words, open("words.json", "w"))
for start, end, word in words:
    print(start, end, word)
