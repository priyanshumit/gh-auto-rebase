#!/usr/bin/env python3
"""Generate icon16/48/128.png from a single master render."""
from PIL import Image, ImageDraw
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / 'icons'
OUT_DIR.mkdir(exist_ok=True)

PURPLE = (130, 80, 223, 255)
WHITE = (255, 255, 255, 255)


def draw_master(size: int = 1024) -> Image.Image:
	img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
	d = ImageDraw.Draw(img)

	pad = size // 24
	radius = size // 5
	d.rounded_rectangle([pad, pad, size - pad, size - pad], radius=radius, fill=PURPLE)

	stroke = size // 16
	dot_r = stroke

	cx = size // 2
	y_top = size * 11 // 32
	y_bot = size * 21 // 32

	x_left = size * 7 // 32
	x_right = size * 25 // 32
	x_mid = size * 17 // 32

	d.line([(x_left, y_bot), (x_right, y_bot)], fill=WHITE, width=stroke)

	d.line([(x_mid, y_top), (x_right, y_top)], fill=WHITE, width=stroke)

	arc_box = [x_left, y_top - stroke // 2, x_mid + stroke, y_bot + stroke // 2]
	d.arc(arc_box, start=180, end=270, fill=WHITE, width=stroke)

	arrow = stroke * 2
	d.polygon(
		[
			(x_right, y_top - arrow),
			(x_right + arrow, y_top),
			(x_right, y_top + arrow),
		],
		fill=WHITE,
	)

	for x, y in [(x_left, y_bot), (x_right, y_bot), (x_mid, y_top)]:
		d.ellipse([(x - dot_r, y - dot_r), (x + dot_r, y + dot_r)], fill=WHITE)

	return img


def main() -> None:
	master = draw_master(1024)
	master.save(OUT_DIR / 'icon1024.png')
	for size in (128, 48, 16):
		resized = master.resize((size, size), Image.LANCZOS)
		resized.save(OUT_DIR / f'icon{size}.png')
		print(f'wrote {OUT_DIR / f"icon{size}.png"}')


if __name__ == '__main__':
	main()
