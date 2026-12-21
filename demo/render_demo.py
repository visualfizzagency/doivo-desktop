#!/usr/bin/env python3
"""Prototype demo: simulated desktop + Photoshop reference-match flow.
Clearly labelled PROTOTYPE / SIMULATED on every frame. Renders PNG frames
then encodes MP4 with ffmpeg. Real Photoshop control needs a Windows PC."""
import os, subprocess, shutil
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1280, 720, 12
OUT = os.path.dirname(os.path.abspath(__file__))
FRAMES = os.path.join(OUT, "frames")
shutil.rmtree(FRAMES, ignore_errors=True); os.makedirs(FRAMES)
F = lambda s, b=False: ImageFont.truetype(
    os.path.expanduser("~/.fonts/HindSiliguri-SemiBold.ttf" if b else "~/.fonts/HindSiliguri-Regular.ttf"), s)
VIOLET, INK, MUTED = (109, 40, 217), (17, 24, 39), (107, 114, 128)
orb = Image.open(os.path.join(OUT, "..", "public", "orb.png")).convert("RGBA").resize((84, 84))

def poster(d, x, y, scale, done):
    w, h = int(340 * scale), int(425 * scale)
    d.rounded_rectangle([x, y, x + w, y + h], 14, fill=(255, 255, 255), outline=(220, 220, 230))
    d.rounded_rectangle([x, y, x + w, y + int(150 * scale)], 14, fill=VIOLET)
    if done >= 1: d.rectangle([x + int(170*scale), y + int(95*scale), x + w - int(15*scale), y + int(320*scale)], fill=(196, 181, 253))
    if done >= 2:
        d.text((x + int(20*scale), y + int(28*scale)), "Free AI", font=F(int(44*scale), True), fill=(255,255,255))
        d.text((x + int(20*scale), y + int(78*scale)), "Agent", font=F(int(44*scale), True), fill=(255,255,255))
    if done >= 3:
        d.rounded_rectangle([x + int(20*scale), y + int(165*scale), x + int(105*scale), y + int(200*scale)], 16, fill=(34,197,94))
        d.text((x + int(38*scale), y + int(170*scale)), "$0 FREE", font=F(int(17*scale), True), fill=(255,255,255))
    if done >= 4:
        d.text((x + int(20*scale), y + int(350*scale)), "Every language.", font=F(int(24*scale)), fill=INK)
        d.text((x + int(20*scale), y + int(385*scale)), "doivoai.com", font=F(int(20*scale), True), fill=VIOLET)

def frame(step, title, sub, done, gate=False, score=None):
    img = Image.new("RGB", (W, H), (238, 240, 248)); d = ImageDraw.Draw(img)
    # desktop + taskbar
    d.rectangle([0, H - 52, W, H], fill=(24, 24, 34))
    d.text((24, H - 40), "Windows desktop (simulated)", font=F(20), fill=(200, 200, 215))
    # Photoshop window
    d.rounded_rectangle([330, 56, 1240, 640], 16, fill=(42, 42, 52))
    d.text((356, 72), "Adobe Photoshop — poster.psd  (simulated)", font=F(22, True), fill=(235,235,240))
    for i, t in enumerate(["File","Edit","Image","Layer","Type","Select","Filter"]):
        d.text((356 + i * 86, 108), t, font=F(19), fill=(180,180,195))
    d.rectangle([356, 142, 500, 614], fill=(56,56,68))
    d.text((372, 156), "Layers", font=F(20, True), fill=(235,235,240))
    layers = ["Headline","Badge $0","Body","Photo","Shape","Background"]
    for i, name in enumerate(layers):
        on = done >= max(1, 5 - i) or done >= 5
        d.rounded_rectangle([368, 196 + i * 52, 488, 238 + i * 52], 8,
                            fill=(109,40,217) if on else (70,70,84))
        d.text((382, 205 + i * 52), name, font=F(19), fill=(255,255,255))
    poster(d, 700, 150, 1.0, done)
    # reference thumbnail
    d.text((36, 64), "Reference", font=F(22, True), fill=INK)
    poster(d, 36, 98, 0.62, 5)
    # orb + caption card
    img.paste(orb, (W - 118, H - 150), orb)
    d.rounded_rectangle([36, 470, 560, 640], 16, fill=(255,255,255))
    d.text((58, 488), f"Step {step}", font=F(20, True), fill=VIOLET)
    d.text((58, 518), title, font=F(30, True), fill=INK)
    d.multiline_text((58, 562), sub, font=F(21), fill=MUTED, spacing=5)
    if gate:
        d.rounded_rectangle([620, 470, 1180, 610], 16, fill=(255,247,237), outline=(253,186,116), width=3)
        d.text((646, 490), "Confirm before I act", font=F(26, True), fill=INK)
        d.text((646, 530), "Ask-first: create poster from reference?", font=F(21), fill=MUTED)
        d.rounded_rectangle([646, 562, 790, 598], 10, fill=VIOLET)
        d.text((668, 568), "Yes, go ahead", font=F(19, True), fill=(255,255,255))
    if score:
        d.rounded_rectangle([620, 500, 1180, 610], 16, fill=(240,253,244), outline=(134,239,172), width=3)
        d.text((646, 522), f"Match score {score}", font=F(30, True), fill=(22,163,74))
        d.text((646, 562), "Exported PNG + PSD · editable layers kept", font=F(21), fill=MUTED)
    # prototype label, every frame
    d.rounded_rectangle([W - 470, 16, W - 16, 56], 10, fill=(220, 38, 38))
    d.text((W - 454, 24), "PROTOTYPE — SIMULATED, NOT REAL PHOTOSHOP", font=F(17, True), fill=(255,255,255))
    return img

scenes = [
    (1, "You drop a reference", "“Ei design ta same-to-same\nPhotoshop e banao.”", 0, False, None, 3),
    (2, "Doivo analyzes it", "Canvas, palette, headline,\nphoto, badge — reading order.", 0, False, None, 3),
    (3, "Ask-first confirm", "Nothing runs without\nyour OK.", 0, True, None, 3),
    (4, "Building layers", "Shape → photo → badge →\nheadline. Editable, fast.", 2, False, None, 3),
    (5, "Screenshot compare", "Layout checked against\nthe reference.", 4, False, None, 3),
    (6, "Iterate until close", "Adjust, re-compare —\nbetter type and spacing.", 5, False, None, 3),
    (7, "Done — better output", "Same-to-same layout,\ncleaner export.", 5, False, "0.94 / 1.00", 4),
]
n = 0
for step, title, sub, done, gate, score, secs in scenes:
    img = frame(step, title, sub, done, gate, score)
    for _ in range(secs * FPS):
        img.save(os.path.join(FRAMES, f"f{n:04d}.png")); n += 1
out = os.path.join(OUT, "doivo-desktop-prototype-demo.mp4")
subprocess.run(["ffmpeg", "-y", "-framerate", str(FPS), "-i", os.path.join(FRAMES, "f%04d.png"),
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out],
               check=True, capture_output=True)
shutil.rmtree(FRAMES)  # file-count quota: delete frames right after encode
print(out, os.path.getsize(out))
