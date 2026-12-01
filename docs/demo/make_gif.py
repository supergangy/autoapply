"""녹화한 프레임(docs/demo/frames/<scene>) → GIF (docs/images/demo-<scene>.gif).
같은 화면이 이어지는 프레임은 하나로 합쳐 길이만 늘리고, 실제 녹화 시간 간격을 그대로 씀.
실행: python docs/demo/make_gif.py fill [너비=900]
"""
import json, os, sys
from PIL import Image, ImageChops

scene = sys.argv[1] if len(sys.argv) > 1 else 'fill'
width = int(sys.argv[2]) if len(sys.argv) > 2 else 900
src = os.path.join('docs', 'demo', 'frames', scene)
times = json.load(open(os.path.join(src, 'times.json')))
names = sorted(f for f in os.listdir(src) if f.endswith('.png'))

frames, durs = [], []
prev = None
for i, name in enumerate(names):
    im = Image.open(os.path.join(src, name)).convert('RGB')
    if im.width != width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    dur = (times[i + 1] - times[i]) if i + 1 < len(times) else 1500
    if prev is not None and ImageChops.difference(prev, im).getbbox() is None:
        durs[-1] += dur  # 같은 화면 → 앞 프레임을 더 오래
        continue
    frames.append(im)
    durs.append(dur)
    prev = im
durs[-1] = max(durs[-1], 2000)  # 마지막 화면은 조금 오래

# 전체에 같은 팔레트 (색 깜빡임 방지): 프레임 몇 장으로 팔레트를 만들어 모두에 적용
sample = Image.new('RGB', (width, frames[0].height * 3))
for k, idx in enumerate([0, len(frames) // 2, len(frames) - 1]):
    sample.paste(frames[idx], (0, frames[0].height * k))
pal = sample.quantize(colors=128, method=Image.Quantize.MEDIANCUT)
q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
out = os.path.join('docs', 'images', f'demo-{scene}.gif')
q[0].save(out, save_all=True, append_images=q[1:], duration=[max(40, int(d)) for d in durs], loop=0, optimize=True, disposal=1)
print(out, len(q), 'frames', round(os.path.getsize(out) / 1024), 'KB', round(sum(durs) / 1000, 1), 's')
