"""Encode the rendered rail sequence with incremental RGBA WebP frames."""
from pathlib import Path
import sys
from PIL import Image

first, output = map(Path, sys.argv[1:3])
frames = [Image.open(p).convert('RGBA') for p in sorted(first.glob('*.png'))]
# Accumulate rounded frame boundaries to keep one full revolution at six seconds.
durations = [round((i + 1) * 6000 / len(frames)) - round(i * 6000 / len(frames))
             for i in range(len(frames))]
frames[0].save(output, format='WEBP', save_all=True, append_images=frames[1:],
               duration=durations, loop=0, quality=79, method=6,
               minimize_size=True, allow_mixed=True)
with Image.open(output) as video:
    assert video.n_frames == len(frames) and video.size == frames[0].size
    print(output.name, video.n_frames, 'frames,', output.stat().st_size, 'bytes')
