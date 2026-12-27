# AI Video Pipeline

This project turns a script and a voiceover into an animated video. The scenes are made with code, so there is no filming and no stock footage.

I use it to make short vertical videos for YouTube. The example in this repo is a 44-second 3D Short about which plane seat is the safest.

## What it does

- Finds the exact time of every word in the voiceover
- Builds 3D cartoon scenes that match those words
- Saves every frame as a picture
- Makes the sound effects, background sound and light music with code
- Joins it all into one MP4

## The steps

1. **Script.** Write a short script in plain English.
2. **Voiceover.** Make the voiceover. The pipeline never changes its speed or tone. It only lowers the volume if the sound would distort.
3. **Word times.** `transcribe.py` finds when each word is said.
4. **Scene plan.** Plan every shot in `templates/scene_plan.md` and approve it before building.
5. **Build.** Claude Code writes the scenes from the plan.
6. **Test pictures.** Render a few frames, look for mistakes and fix them.
7. **Full render.** Render all frames, then check them on one big sheet.
8. **Sound and export.** Mix the sound and make the final MP4.

## Tools used

| Tool | What it does here |
|------|-------------------|
| Claude Code | Writes and fixes the code from my directions |
| three.js | Draws the 3D scenes |
| Playwright | Opens the scenes in a hidden browser and saves each frame |
| faster-whisper | Finds the time of each word |
| Python (NumPy, SciPy, OpenCV) | Makes the sound and the review sheets |
| ffmpeg | Reads the audio and makes the final MP4 |
| Hyperframes | For 2D explainer videos. This repo has my instructions file for it, not a finished Hyperframes project |

## What is in each folder

```
index.html     Loads the scenes and draws one frame at a time
engine/        Characters, props, camera, lighting and effects
example/       The scenes for the plane seat Short
scripts/       Word times, rendering, review sheet, sound and export
templates/     Empty scene plan to fill in
skills/        Instructions that tell Claude how to make a Hyperframes video
```

## How to run it

You need [Node.js](https://nodejs.org), [Python 3](https://www.python.org) and [ffmpeg](https://ffmpeg.org).

**1. Install**

```bash
npm install
npx playwright install chromium
pip install -r requirements.txt
```

**2. Render a few test pictures**

```bash
node scripts/render_frames.js --only 0,500,900 stills
```

**3. Make the full example video**

```bash
node scripts/render_frames.js 0 1313 1 frames
python scripts/review_sheet.py frames 0 1313 7 sheet.jpg
python scripts/mix_audio.py
python scripts/encode.py frames mix.wav video.mp4
```

The full render is slow. It took about 2 to 3 seconds per frame on a computer with no graphics card. If it stops, run the same command again and it carries on from where it was.

The voiceover is not in this repo, so the example has sound effects but no voice. To use your own:

```bash
python scripts/transcribe.py voiceover.wav
python scripts/mix_audio.py voiceover.wav
```

**4. Make your own video**

Copy `example/scenes.js`, change the scenes, and set the times to match your `words.json`. The sound times and the video length are in `scripts/mix_audio.py`.

## My part

I direct the videos and Claude writes most of the code. My part is:

- Choosing the topics and the style
- Shaping the script and sending it back when the hook is weak
- Making the voiceover
- Setting the rules, such as smooth camera moves, no objects passing through each other, and quiet sound effects
- Approving the scene plan before anything is built
- Reviewing the videos and asking for fixes

## What is not included

There is no footage, music, voice recording or finished video here. Every sound in the example is made by the code.
