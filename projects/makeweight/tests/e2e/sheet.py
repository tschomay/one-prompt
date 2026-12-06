# python3 tests/e2e/sheet.py out.png w h file1 file2 ...  — contact sheet, images resized to w×h
import sys
from PIL import Image
out, w, h, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
cols = min(len(files), int(sys.argv[0] and 6))
rows = (len(files) + cols - 1) // cols
o = Image.new('RGB', (cols * (w + 10) - 10, rows * (h + 10) - 10), 'white')
for k, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((w, h))
    o.paste(im, ((k % cols) * (w + 10), (k // cols) * (h + 10)))
o.save(out, quality=85)
