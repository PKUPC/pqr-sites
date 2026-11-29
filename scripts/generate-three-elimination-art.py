"""Convert the completion GIF to fixed-grid colored text frames (requires Pillow)."""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageSequence


COLUMNS = 96
ROWS = 54
COLOR_KEYS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/"
OUTPUT = Path(__file__).resolve().parents[1] / "src/sites/three-elimination/components"


def brightness(color):
    r, g, b = color
    return (299 * r + 587 * g + 114 * b) / 1000


def average(colors):
    return tuple(sum(channel) // len(colors) for channel in zip(*colors))


def sample_cell(pixels, region):
    x0, y0, x1, y1 = region
    samples = [
        pixels[x, y][:3]
        for y in range(y0, y1)
        for x in range(x0, x1)
        if pixels[x, y][3] >= 128
    ]
    if len(samples) < (x1 - x0) * (y1 - y0) * 0.26:
        return None

    outline = [color for color in samples if max(color) < 62]
    if len(outline) >= len(samples) * 0.24:
        coverage = len(outline) / ((x1 - x0) * (y1 - y0))
        glyph = "@" if coverage >= 0.65 else "#" if coverage >= 0.38 else "+"
        return glyph, average(outline)

    orange = [(r, g, b) for r, g, b in samples if r > 180 and r - g > 95 and g - b > 16]
    if len(orange) >= len(samples) * 0.30:
        # Preserve the white digits and rim where they share a cell with orange ink.
        white = sum(min(color) > 224 for color in samples)
        return None if white >= len(samples) * 0.38 else ("#", average(orange))

    r, g, b = color = average(samples)
    light = brightness(color)
    chroma = max(color) - min(color)
    if light > 233:
        return None
    if light > 205:
        return (":" if chroma > 30 else "."), color
    if r > g + 37 and r > b + 18:
        return ("W" if light < 125 else "m" if light < 165 else "o"), color
    if light < 100:
        return ("M" if light < 65 else "X"), color
    return ("O" if light < 150 else "o"), color


def sample_frame(frame):
    rgba = frame.convert("RGBA")
    width, height = rgba.size
    pixels = rgba.load()
    return [
        [
            sample_cell(
                pixels,
                (
                    x * width // COLUMNS,
                    y * height // ROWS,
                    (x + 1) * width // COLUMNS,
                    (y + 1) * height // ROWS,
                ),
            )
            for x in range(COLUMNS)
        ]
        for y in range(ROWS)
    ]


def make_palette(frames):
    colors = [cell[1] for _, rows in frames for row in rows for cell in row if cell]
    sample = Image.new("RGB", (len(colors), 1))
    sample.putdata(colors)
    palette = sample.quantize(colors=len(COLOR_KEYS)).getpalette()
    return [tuple(palette[i : i + 3]) for i in range(0, len(COLOR_KEYS) * 3, 3)]


def encode_frames(frames, palette):
    color_indices = {}

    def encode_cell(cell):
        if cell is None:
            return "  "
        glyph, color = cell
        if color not in color_indices:
            color_indices[color] = min(
                range(len(palette)),
                key=lambda i: sum((a - b) ** 2 for a, b in zip(color, palette[i])),
            )
        return COLOR_KEYS[color_indices[color]] + glyph

    return [
        {"duration": duration, "rows": ["".join(map(encode_cell, row)) for row in rows]}
        for duration, rows in frames
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    with Image.open(parser.parse_args().source) as image:
        if getattr(image, "n_frames", 1) < 2 or min(image.size) < COLUMNS:
            parser.error("the source must be an animated image at least 96 pixels wide and high")
        frames = [
            (frame.info.get("duration", 100) or 100, sample_frame(frame))
            for frame in ImageSequence.Iterator(image)
        ]

    palette = make_palette(frames)
    first, *rest = encode_frames(frames, palette)
    colors = {key: "#{:02x}{:02x}{:02x}".format(*color) for key, color in zip(COLOR_KEYS, palette)}
    for name, data in (
        ("completionArt.json", {"palette": colors, "first": first}),
        ("completionArtAnimation.json", rest),
    ):
        (OUTPUT / name).write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
