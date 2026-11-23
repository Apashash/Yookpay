from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "documents" / "branding"
OUT.mkdir(parents=True, exist_ok=True)


def remove_connected_light_background(source: Path, target: Path) -> None:
    image = Image.open(source).convert("RGBA")
    pixels = image.load()
    width, height = image.size
    queue = deque()
    visited = bytearray(width * height)

    def is_background(r: int, g: int, b: int) -> bool:
        return min(r, g, b) >= 224 and max(r, g, b) - min(r, g, b) <= 35

    for x in range(width):
        queue.append((x, 0))
        queue.append((x, height - 1))
    for y in range(height):
        queue.append((0, y))
        queue.append((width - 1, y))

    while queue:
        x, y = queue.popleft()
        index = y * width + x
        if visited[index]:
            continue
        visited[index] = 1
        r, g, b, _ = pixels[x, y]
        if not is_background(r, g, b):
            continue
        pixels[x, y] = (r, g, b, 0)
        if x:
            queue.append((x - 1, y))
        if x + 1 < width:
            queue.append((x + 1, y))
        if y:
            queue.append((x, y - 1))
        if y + 1 < height:
            queue.append((x, y + 1))

    alpha = image.getchannel("A")
    bbox = alpha.getbbox()
    if bbox:
        image = image.crop(bbox)
    image.save(target, "PNG", optimize=True)


def recolor_yookpay_mark(source: Path, target: Path) -> None:
    image = Image.open(source).convert("RGBA")
    pixels = image.load()
    width, height = image.size
    lime = (217, 239, 146)

    for y in range(height):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            if a and g > r + 30 and b > r + 20 and g >= b * 0.78:
                pixels[x, y] = (*lime, a)

    bbox = image.getchannel("A").getbbox()
    if bbox:
        image = image.crop(bbox)
    image.save(target, "PNG", optimize=True)


remove_connected_light_background(
    Path("attached_assets/IMG_1051_1795414938239.png"),
    OUT / "ashtechpay-transparent.png",
)
recolor_yookpay_mark(
    ROOT / "public" / "logo.png",
    OUT / "yookpay-lime-transparent.png",
)
print(f"Prepared transparent logos in {OUT}")
