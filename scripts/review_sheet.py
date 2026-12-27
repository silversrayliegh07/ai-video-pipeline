"""Put many frames on one sheet so mistakes are easy to spot.
Usage: python scripts/review_sheet.py frames 0 1313 7 sheet.jpg   (folder, start, end, step, output)"""
import os, sys
import cv2, numpy as np

folder, start, end, step, output = sys.argv[1], *map(int, sys.argv[2:5]), sys.argv[5]
found = [f for f in range(start, end, step) if os.path.exists(f"{folder}/f{f:05d}.jpg")]
if not found:
    sys.exit("No frames found")
W, H, COLS = 190, 338, 11
sheet = np.zeros((-(-len(found) // COLS) * H, COLS * W, 3), np.uint8)
for i, f in enumerate(found):
    im = cv2.resize(cv2.imread(f"{folder}/f{f:05d}.jpg"), (W, H), interpolation=cv2.INTER_AREA)
    cv2.putText(im, str(f), (4, 14), 0, .42, (0, 0, 0), 3)
    cv2.putText(im, str(f), (4, 14), 0, .42, (255, 255, 255), 1)
    r, c = divmod(i, COLS)
    sheet[r * H:r * H + H, c * W:c * W + W] = im
cv2.imwrite(output, sheet)
