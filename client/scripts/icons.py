"""Export web and PWA assets from the approved SIGES logo."""
from pathlib import Path
from PIL import Image, ImageDraw

client = Path(__file__).resolve().parents[1]
output = client / 'public' / 'brand'
output.mkdir(parents=True, exist_ok=True)
original = Image.open(client / 'branding' / 'siges-original.png').convert('RGBA')

# Discard nearly invisible pixels outside the design, preserving its visible edges.
original.putalpha(original.getchannel('A').point(lambda alpha: alpha if alpha >= 12 else 0))
lockup = original.crop(original.getbbox())
lockup.thumbnail((1000, 250), Image.Resampling.LANCZOS)
lockup.save(output / 'siges.png', optimize=True)

# Keep the original outline for navy surfaces and raise the contrast of both inks.
cobalt = lockup.getchannel('B').point(lambda blue: 255 if blue >= 95 else 0)
on_navy = Image.composite(
    Image.new('RGB', lockup.size, '#8ab7ff'),
    Image.new('RGB', lockup.size, '#f5f8ff'),
    cobalt,
)
on_navy.putalpha(lockup.getchannel('A'))
on_navy.save(output / 'siges-on-navy.png', optimize=True)

# The clear gap between the symbol and SIGES starts before x=718 in the approved file.
symbol = original.crop((0, 0, 718, original.height))
symbol = symbol.crop(symbol.getbbox())

for filename, size, ratio, rounded in [
    ('siges-favicon.png', 32, .76, True),
    ('siges-apple-touch.png', 180, .69, False),
    ('siges-icon-192.png', 192, .69, True),
    ('siges-icon-512.png', 512, .69, True),
    ('siges-maskable.png', 512, .61, False),
]:
    icon = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    painter = ImageDraw.Draw(icon)
    if rounded:
        painter.rounded_rectangle((0, 0, size - 1, size - 1), radius=round(size * .22), fill='#edf4ff')
    else:
        painter.rectangle((0, 0, size - 1, size - 1), fill='#edf4ff')
    mark = symbol.copy()
    mark.thumbnail((round(size * ratio), round(size * ratio)), Image.Resampling.LANCZOS)
    icon.alpha_composite(mark, ((size - mark.width) // 2, (size - mark.height) // 2))
    (icon if rounded else icon.convert('RGB')).save(output / filename, optimize=True)
