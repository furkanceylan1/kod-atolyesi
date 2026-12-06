"""Scratch GUI standalone paketini docs/gui altina kopyalar ve publicPath'i yamar."""
import shutil, sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
KAYNAK = KOK / "node_modules" / "@scratch" / "scratch-gui" / "dist"
HEDEF = KOK / "docs" / "gui"

if HEDEF.exists():
    shutil.rmtree(HEDEF)
HEDEF.mkdir(parents=True)

def kopyala(src: Path, dst: Path):
    for p in src.rglob("*"):
        if p.is_dir() or p.suffix == ".map" or p.name.endswith(".hex"):
            continue
        hedef = dst / p.relative_to(src)
        hedef.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, hedef)

kopyala(KAYNAK / "static", HEDEF / "static")
kopyala(KAYNAK / "chunks", HEDEF / "chunks")
for ad in ["extension-worker.js", "scratch-gui-standalone.js.LICENSE.txt"]:
    shutil.copy2(KAYNAK / ad, HEDEF / ad)
for ad in ["LICENSE", "TRADEMARK"]:
    shutil.copy2(KAYNAK.parent / ad, HEDEF / ad)

js = (KAYNAK / "scratch-gui-standalone.js").read_text(encoding="utf-8")
eski = '__webpack_require__.p="/"'
adet = js.count(eski)
if adet != 1:
    sys.exit(f"publicPath yamasi bulunamadi (adet={adet})")
js = js.replace(eski, '__webpack_require__.p=(globalThis.KA_GUI_BASE||"/")')
yamalar = [
    ('__nested_webpack_require_105631__.p="/"', '__nested_webpack_require_105631__.p=(globalThis.KA_GUI_BASE||"/")'),
    ('On.currentLocale_="en",On.locales=', 'On.currentLocale_=(globalThis.KA_LOCALE||"en"),On.locales='),
    ('new Worker("./extension-worker.js"', 'new Worker((globalThis.KA_GUI_BASE||"./")+"extension-worker.js"'),
]
for a, b in yamalar:
    if js.count(a) != 1:
        sys.exit(f"yama bulunamadi: {a} (adet={js.count(a)})")
    js = js.replace(a, b)
js = js.replace("//# sourceMappingURL=scratch-gui-standalone.js.map", "")
(HEDEF / "scratch-gui-standalone.js").write_text(js, encoding="utf-8")

# chunk dosyalarindaki sourcemap satirlarini temizle (map dosyalari kopyalanmiyor)
for p in (HEDEF / "chunks").glob("*.js"):
    t = p.read_text(encoding="utf-8")
    p.write_text("\n".join(l for l in t.splitlines() if not l.startswith("//# sourceMappingURL")), encoding="utf-8")
print("tamam:", sum(1 for _ in HEDEF.rglob("*")), "oge")
