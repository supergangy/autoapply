#!/usr/bin/env bash
# 웹 스토어 제출 자료 만들기 — 아이콘·스크린샷·홍보 타일 PNG + 제출용 zip
# 먼저 저장소 루트에서 서버를 켜 두기:  python -m http.server 8765 --bind 127.0.0.1
# 실행:  bash store/build.sh
set -euo pipefail
cd "$(dirname "$0")"
ROOT=..
BASE=${BASE:-http://127.0.0.1:8765}
CHROME=${CHROME:-"/c/Program Files/Google/Chrome/Application/chrome.exe"}
TMP=$(mktemp -d)
run() { "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run --no-default-browser-check \
  --user-data-dir="$(cygpath -w "$TMP" 2>/dev/null || echo "$TMP")" --force-device-scale-factor=1 "$@" 2>/dev/null; }
win() { cygpath -w "$1" 2>/dev/null || echo "$1"; }

# 1) 아이콘 16/32/48/128 (투명 배경)
run --virtual-time-budget=5000 --dump-dom "$BASE/store/icons.html" > "$TMP/icons.html"
python -I - "$TMP/icons.html" "$ROOT/extension/icons" <<'PY'
import sys, re, json, base64, os
t = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'ICONS(\{.*?\})END', t, re.S)
assert m, 'icons.html 결과 없음'
for size, url in json.loads(m.group(1)).items():
    open(os.path.join(sys.argv[2], f'icon{size}.png'), 'wb').write(base64.b64decode(url.split(',', 1)[1]))
    print('icon', size)
PY

# 2) 스크린샷 1280x800, 홍보 타일 440x280
shot() { run --window-size="$2" --virtual-time-budget=30000 --screenshot="$(win "$PWD/images/$3")" "$BASE/store/$1" && echo "$3"; }
mkdir -p images
shot shots/shot-1-fill.html    1280,800 screenshot-1-fill.png
shot shots/shot-2-auto.html    1280,800 screenshot-2-auto.png
shot shots/shot-3-popup.html   1280,800 screenshot-3-popup.png
shot shots/shot-4-profile.html 1280,800 screenshot-4-profile.png
shot shots/promo-small.html    440,280  promo-small-440x280.png

# 3) 제출용 zip (manifest.json이 zip 맨 위에 오도록 extension 폴더 안에서)
VER=$(python -I -c "import json;print(json.load(open('../extension/manifest.json',encoding='utf-8'))['version'])")
mkdir -p dist
rm -f "dist/autoapply-$VER-webstore.zip"
(cd ../extension && python -I -c "
import zipfile, os, sys
z = zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED)
for d, _, fs in os.walk('.'):
    for f in fs:
        p = os.path.join(d, f)[2:].replace(os.sep, '/')
        z.write(p, p)
z.close()
" "../store/dist/autoapply-$VER-webstore.zip")
echo "dist/autoapply-$VER-webstore.zip"
rm -rf "$TMP"
