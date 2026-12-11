"""Recreate the SIGES app icons using only simple drawing primitives."""
from pathlib import Path
from PIL import Image, ImageDraw

public = Path(__file__).resolve().parents[1] / "public"

for size, variant in [(192, "192"), (512, "512"), (512, "maskable")]:
    image = Image.new("RGB", (size, size), "#2461c6")
    draw = ImageDraw.Draw(image)
    def coord(*values):
        return tuple(round(size * value) for value in values)
    draw.rounded_rectangle(coord(.295,.29,.705,.755), radius=round(size*.045),
                           outline="white", width=round(size*.035))
    draw.rounded_rectangle(coord(.403,.235,.597,.352), radius=round(size*.025),
                           fill="#2461c6", outline="white", width=round(size*.029))
    draw.line([coord(.38,.51), coord(.44,.565), coord(.55,.45)], fill="#d0e4ff", width=round(size*.027))
    draw.line([coord(.38,.64), coord(.61,.64)], fill="white", width=round(size*.027))
    image.save(public / f"icon-{variant}.png", optimize=True)
