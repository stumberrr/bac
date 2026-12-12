#!/usr/bin/env python3
"""
make_subs.py  |  Makes the subtitle files for the reels.

Run this on YOUR computer (the game's videos are not in the cloud copy). It listens to media/BAC1.mp4, BAC2.mp4, BAC3.mp4 and writes
media/subs/BAC1.vtt, BAC2.vtt, BAC3.vtt. The game's CC button appears as soon as a .vtt exists for that video. Nothing is uploaded: the speech
recognition (Whisper) runs on your own PC.

SETUP (once):    pip install faster-whisper imageio-ffmpeg
RUN:             cd C:\\Users\\jason\\Downloads\\bac-game
                 python tools\\make_subs.py                 (all three videos)
                 python tools\\make_subs.py 2               (only BAC2.mp4)
                 python tools\\make_subs.py --model medium  (faster, a bit less accurate; default is large-v3, which wants ~5 GB of RAM/VRAM)

ACCURACY: speech recognition is very good but not perfect, especially with names and slang. So the script ALSO writes media/subs/BACn.review.txt,
a plain list of every line with its time. Read it while watching the video and fix mistakes directly in the .vtt (it is just text:
"00:01:02.500 --> 00:01:04.000" then the words). The VOCAB list below teaches it the names used in the videos; add anything that gets misspelled.
"""
import sys, os, argparse, types, subprocess

# Some Windows PCs can't load "av" (the audio library faster-whisper normally uses: "DLL load failed ... _core").
# So this script reads the audio itself with a small bundled ffmpeg (from imageio-ffmpeg) and gives faster-whisper plain numbers,
# and if "av" can't load it puts a harmless stand-in in its place. SETUP: pip install faster-whisper imageio-ffmpeg
try:
    import av  # noqa: F401
except Exception:
    sys.modules["av"] = types.ModuleType("av")

def load_audio(path):
    """the video's sound as 16 kHz mono floats, which is what Whisper wants"""
    import numpy as np
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        exe = "ffmpeg"
    p = subprocess.run([exe, "-nostdin", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode != 0 or not p.stdout:
        sys.exit("Couldn't read the sound from %s:\n%s\nRun: pip install imageio-ffmpeg" % (path, p.stderr.decode(errors="replace")[:400]))
    return np.frombuffer(p.stdout, dtype=np.float32)

VOCAB = "Timrek, Mortimer, Stumberr, Stumberrr, BAC, Back And Committed, Discord, Valor, Vanquish, Jason, Brandon, Bagel, Val, RNGdle, Hey look"
MAXCHARS = 42      # longest subtitle line
MAXLINES = 2       # lines per cue
MAXSECS = 6.0      # longest time a cue stays up

def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return "%02d:%02d:%06.3f" % (h, m, s)

def wrap(text):
    """split a sentence into lines of at most MAXCHARS characters"""
    words, lines, cur = text.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > MAXCHARS:
            lines.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur: lines.append(cur)
    return lines

def cues(segments):
    """segments: [(start, end, text)] -> [(start, end, [lines])] with long segments split in proportion to their text"""
    out = []
    for a, b, text in segments:
        text = " ".join(text.split())
        if not text: continue
        lines = wrap(text)
        groups = [lines[i:i + MAXLINES] for i in range(0, len(lines), MAXLINES)]
        total = sum(len(" ".join(g)) for g in groups) or 1
        t = a
        for g in groups:
            d = (b - a) * len(" ".join(g)) / total
            end = min(t + d, t + MAXSECS) if len(groups) > 1 or d > MAXSECS else t + d
            out.append((t, max(end, t + .3), g)); t += d
    return out

def vtt(cs):
    s = "WEBVTT\n\n"
    for a, b, g in cs:
        s += "%s --> %s\n%s\n\n" % (ts(a), ts(b), "\n".join(g))
    return s

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="*", default=["1", "2", "3"])
    ap.add_argument("--model", default="large-v3")
    ap.add_argument("--media", default="media")
    a = ap.parse_args()
    from faster_whisper import WhisperModel
    model = WhisperModel(a.model, device="cpu", compute_type="int8")   # CPU only: works on every PC (a GPU would need extra NVIDIA files)
    os.makedirs(os.path.join(a.media, "subs"), exist_ok=True)
    for n in a.videos:
        src = os.path.join(a.media, "BAC%s.mp4" % n)
        if not os.path.exists(src): print("skipping, not found:", src); continue
        print("Listening to", src, "(this takes a while)...")
        segs, _ = model.transcribe(load_audio(src), language="en", initial_prompt=VOCAB, vad_filter=True, beam_size=5, condition_on_previous_text=False)
        cs = cues([(s.start, s.end, s.text) for s in segs])
        base = os.path.join(a.media, "subs", "BAC%s" % n)
        open(base + ".vtt", "w", encoding="utf-8").write(vtt(cs))
        open(base + ".review.txt", "w", encoding="utf-8").write("\n".join("[%s] %s" % (ts(x)[:-4], " ".join(g)) for x, _, g in cs))
        print("wrote", base + ".vtt", "(%d subtitles)" % len(cs), "and", base + ".review.txt")
    print("Done. Read the .review.txt files while watching and fix any mistakes in the .vtt files.")

if __name__ == "__main__":
    main()
