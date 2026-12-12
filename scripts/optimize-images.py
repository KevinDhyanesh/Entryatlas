#!/usr/bin/env python3
"""Resize building illustrations and write an AVIF copy next to each one.

Run from the repository root after adding or replacing a picture in
public/images (needs Pillow 11 or later, for AVIF):

    python3 scripts/optimize-images.py

Each picture is scaled down to at most 1200 px wide. The JPEG is saved again
as a smaller progressive file and an .avif with the same name is written next
to it. The app shows the AVIF and falls back to the JPEG in older browsers,
so every picture in public/images needs both files.
"""
from pathlib import Path

from PIL import Image

MAX_WIDTH = 1200

for path in sorted(Path('public/images').glob('*.jpg')):
    image = Image.open(path).convert('RGB')
    if image.width > MAX_WIDTH:
        image = image.resize((MAX_WIDTH, round(image.height * MAX_WIDTH / image.width)), Image.LANCZOS)
    image.save(path, 'JPEG', quality=72, optimize=True, progressive=True)
    image.save(path.with_suffix('.avif'), 'AVIF', quality=45)
    print(f'{path}: {image.width}x{image.height}, '
          f'{path.stat().st_size // 1024} KB JPEG, {path.with_suffix(".avif").stat().st_size // 1024} KB AVIF')
