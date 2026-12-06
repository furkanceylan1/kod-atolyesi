"""Ders baslangic projelerini (.sb3) uretir.

Kullanim: py -I araclar/proje_uret.py
Cikti: docs/projeler/*.sb3
"""
import hashlib
import io
import json
import zipfile
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
KARAKTER = KOK / "kaynak" / "karakter"
CIKTI = KOK / "docs" / "projeler"
CIKTI.mkdir(parents=True, exist_ok=True)


# ------------------------------------------------------------------ varliklar
class Varliklar:
    def __init__(self):
        self.dosyalar = {}

    def ekle(self, veri: bytes, uzanti: str) -> tuple[str, str]:
        md5 = hashlib.md5(veri).hexdigest()
        ad = f"{md5}.{uzanti}"
        self.dosyalar[ad] = veri
        return md5, ad


def svg_kostum(v: Varliklar, ad: str, svg: str, merkez):
    md5, md5ext = v.ekle(svg.encode("utf-8"), "svg")
    return {"name": ad, "bitmapResolution": 1, "dataFormat": "svg", "assetId": md5,
            "md5ext": md5ext, "rotationCenterX": merkez[0], "rotationCenterY": merkez[1]}


def png_kostum(v: Varliklar, ad: str, yol: Path):
    from PIL import Image
    veri = yol.read_bytes()
    w, h = Image.open(yol).size
    md5, md5ext = v.ekle(veri, "png")
    return {"name": ad, "bitmapResolution": 2, "dataFormat": "png", "assetId": md5,
            "md5ext": md5ext, "rotationCenterX": w // 2, "rotationCenterY": h // 2}


# ------------------------------------------------------------------ bloklar
class Bloklar:
    def __init__(self, onek: str):
        self.onek = onek
        self.sayac = 0
        self.b = {}

    def _id(self):
        self.sayac += 1
        return f"{self.onek}{self.sayac:03d}"

    def blok(self, opcode, inputs=None, fields=None, shadow=False):
        i = self._id()
        self.b[i] = {"opcode": opcode, "next": None, "parent": None, "inputs": inputs or {},
                     "fields": fields or {}, "shadow": shadow, "topLevel": False}
        return i

    def golge(self, opcode, alan, deger):
        return self.blok(opcode, fields={alan: [deger, None]}, shadow=True)

    def zincir(self, ids, x=None, y=None):
        """Bloklari alt alta baglar, ilkini (x,y verilirse) en ust blok yapar."""
        for a, b in zip(ids, ids[1:]):
            self.b[a]["next"] = b
            self.b[b]["parent"] = a
        if x is not None:
            self.b[ids[0]].update({"topLevel": True, "x": x, "y": y})
        return ids[0]

    def ic(self, ebeveyn, girdi, cocuk_ilk, tur=2):
        self.b[ebeveyn]["inputs"][girdi] = [tur, cocuk_ilk]
        self.b[cocuk_ilk]["parent"] = ebeveyn

    # sik kullanilan bloklar
    def bayrak(self):
        return self.blok("event_whenflagclicked")

    def tiklaninca(self):
        return self.blok("event_whenthisspriteclicked")

    def tus(self, tus):
        return self.blok("event_whenkeypressed", fields={"KEY_OPTION": [tus, None]})

    def kilik(self, ad):
        g = self.golge("looks_costume", "COSTUME", ad)
        i = self.blok("looks_switchcostumeto", inputs={"COSTUME": [1, g]})
        self.b[g]["parent"] = i
        return i

    def bekle(self, sn):
        return self.blok("control_wait", inputs={"DURATION": [1, [5, str(sn)]]})

    def x_degistir(self, d):
        return self.blok("motion_changexby", inputs={"DX": [1, [4, str(d)]]})

    def git(self, x, y):
        return self.blok("motion_gotoxy", inputs={"X": [1, [4, str(x)]], "Y": [1, [4, str(y)]]})

    def surekli(self, ic_ilk):
        i = self.blok("control_forever")
        self.ic(i, "SUBSTACK", ic_ilk)
        return i

    def eger_degilse(self, kosul, ise_ilk, degilse_ilk):
        i = self.blok("control_if_else")
        self.ic(i, "CONDITION", kosul)
        self.ic(i, "SUBSTACK", ise_ilk)
        self.ic(i, "SUBSTACK2", degilse_ilk)
        return i

    def eger(self, kosul, ise_ilk):
        i = self.blok("control_if")
        self.ic(i, "CONDITION", kosul)
        self.ic(i, "SUBSTACK", ise_ilk)
        return i

    def degiyor_mu(self, kukla):
        g = self.golge("sensing_touchingobjectmenu", "TOUCHINGOBJECTMENU", kukla)
        i = self.blok("sensing_touchingobject", inputs={"TOUCHINGOBJECTMENU": [1, g]})
        self.b[g]["parent"] = i
        return i

    def de(self, metin, sn=None):
        if sn is None:
            return self.blok("looks_say", inputs={"MESSAGE": [1, [10, metin]]})
        return self.blok("looks_sayforsecs", inputs={"MESSAGE": [1, [10, metin]], "SECS": [1, [4, str(sn)]]})

    def goster(self):
        return self.blok("looks_show")

    def gizle(self):
        return self.blok("looks_hide")


# ------------------------------------------------------------------ hedefler
def kukla(ad, kostumler, bloklar=None, x=0, y=0, katman=1, gorunur=True, boyut=100, mevcut=0):
    return {"isStage": False, "name": ad, "variables": {}, "lists": {}, "broadcasts": {},
            "blocks": bloklar or {}, "comments": {}, "currentCostume": mevcut, "costumes": kostumler,
            "sounds": [], "volume": 100, "layerOrder": katman, "visible": gorunur, "x": x, "y": y,
            "size": boyut, "direction": 90, "draggable": True, "rotationStyle": "left-right"}


def sahne(dekorlar, degiskenler=None):
    return {"isStage": True, "name": "Stage", "variables": degiskenler or {}, "lists": {},
            "broadcasts": {}, "blocks": {}, "comments": {}, "currentCostume": 0,
            "costumes": dekorlar, "sounds": [], "volume": 100, "layerOrder": 0, "tempo": 60,
            "videoTransparency": 50, "videoState": "on", "textToSpeechLanguage": None}


def yaz(ad, hedefler, v: Varliklar):
    proje = {"targets": hedefler, "monitors": [], "extensions": [],
             "meta": {"semver": "3.0.0", "vm": "15.4.0", "agent": "Terakki Kod Atolyesi"}}
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("project.json", json.dumps(proje, ensure_ascii=False))
        for dosya, veri in v.dosyalar.items():
            z.writestr(dosya, veri)
    (CIKTI / ad).write_bytes(tampon.getvalue())
    print("yazildi:", ad, len(tampon.getvalue()) // 1024, "KB")


# ------------------------------------------------------------------ cizimler
DEKOR_LAVABO = """<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
<rect width="480" height="360" fill="#EEF5F3"/>
<g stroke="#DCE9E5" stroke-width="2">
<line x1="0" y1="40" x2="480" y2="40"/><line x1="0" y1="80" x2="480" y2="80"/><line x1="0" y1="120" x2="480" y2="120"/><line x1="0" y1="160" x2="480" y2="160"/>
<line x1="60" y1="0" x2="60" y2="170"/><line x1="120" y1="0" x2="120" y2="170"/><line x1="180" y1="0" x2="180" y2="170"/><line x1="240" y1="0" x2="240" y2="170"/><line x1="300" y1="0" x2="300" y2="170"/><line x1="360" y1="0" x2="360" y2="170"/><line x1="420" y1="0" x2="420" y2="170"/>
</g>
<rect x="0" y="170" width="480" height="8" fill="#215732"/>
<rect x="0" y="178" width="480" height="4" fill="#FFC72C"/>
<rect x="0" y="300" width="480" height="60" fill="#D9C7A8"/>
<g stroke="#C7B28E" stroke-width="2"><line x1="0" y1="320" x2="480" y2="320"/><line x1="0" y1="340" x2="480" y2="340"/></g>
<rect x="312" y="52" width="96" height="100" rx="10" fill="#DDF1F8" stroke="#8FA6AE" stroke-width="5"/>
<line x1="330" y1="120" x2="372" y2="70" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/>
<line x1="348" y1="132" x2="384" y2="90" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
<rect x="250" y="214" width="220" height="22" rx="4" fill="#B7C5CB"/>
<rect x="258" y="236" width="204" height="64" fill="#7E97A2"/>
<line x1="360" y1="240" x2="360" y2="296" stroke="#6A838E" stroke-width="3"/>
<circle cx="350" cy="268" r="3" fill="#E6EEF0"/><circle cx="370" cy="268" r="3" fill="#E6EEF0"/>
<ellipse cx="360" cy="220" rx="62" ry="12" fill="#FFFFFF" stroke="#8FA6AE" stroke-width="3"/>
<ellipse cx="360" cy="221" rx="46" ry="7" fill="#D6E4E8"/>
<rect x="432" y="186" width="20" height="28" rx="5" fill="#9CCC65" stroke="#6B9A3A" stroke-width="2"/>
<rect x="437" y="176" width="10" height="12" rx="2" fill="#6B9A3A"/>
<rect x="30" y="60" width="70" height="40" rx="6" fill="#FFFFFF" stroke="#215732" stroke-width="3"/>
<text x="65" y="86" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="bold" fill="#215732" text-anchor="middle">LAVABO</text>
</svg>"""


def musluk(acik: bool) -> str:
    su = ""
    if acik:
        su = ('<rect x="64" y="46" width="12" height="78" rx="6" fill="#4FC3F7" opacity="0.9"/>'
              '<rect x="67" y="50" width="3" height="66" rx="1.5" fill="#E1F5FE"/>'
              '<ellipse cx="70" cy="124" rx="16" ry="4" fill="#81D4FA"/>')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="100" height="130" viewBox="0 0 100 130">
{su}
<rect x="40" y="58" width="20" height="62" rx="5" fill="#B0BEC5" stroke="#607D8B" stroke-width="3"/>
<path d="M44 62 L44 34 Q44 22 56 22 L72 22 Q80 22 80 30 L80 44 L64 44 L64 38 L60 38 L60 62 Z" fill="#CFD8DC" stroke="#607D8B" stroke-width="3" stroke-linejoin="round"/>
<rect x="34" y="10" width="32" height="10" rx="5" fill="#90A4AE" stroke="#607D8B" stroke-width="3"/>
<rect x="46" y="16" width="8" height="8" fill="#607D8B"/>
<rect x="30" y="116" width="40" height="10" rx="3" fill="#90A4AE" stroke="#607D8B" stroke-width="3"/>
</svg>"""


# ------------------------------------------------------------------ hafta 13
def hafta13(tur: str):
    """tur: baslangic | hatali | cozum"""
    v = Varliklar()
    dekor = svg_kostum(v, "Lavabo", DEKOR_LAVABO, (240, 180))
    m_kapali = svg_kostum(v, "kapali", musluk(False), (50, 60))
    m_acik = svg_kostum(v, "acik", musluk(True), (50, 60))
    teri_k = png_kostum(v, "Teri", KARAKTER / "teri_300.png")
    tera_k = png_kostum(v, "Tera", KARAKTER / "tera_300.png")

    def karakter_bloklari(onek):
        b = Bloklar(onek)
        b.zincir([b.bayrak(), b.git(-150, -60)], x=40, y=40)
        return b.b

    mb = Bloklar("m")
    if tur in ("hatali", "cozum"):
        # 1. gorev: tiklaninca 2 sn su
        mb.zincir([mb.tiklaninca(), mb.kilik("acik"), mb.bekle(2), mb.kilik("kapali")], x=40, y=40)
        # 3. gorev: akilli musluk
        kosul = mb.degiyor_mu("Teri")
        if tur == "hatali":
            ic = mb.eger(kosul, mb.kilik("acik"))  # HATA: degilse kismi yok, su hic durmuyor
        else:
            ic = mb.eger_degilse(kosul, mb.kilik("acik"), mb.kilik("kapali"))
        mb.zincir([mb.bayrak(), mb.kilik("kapali"), mb.surekli(ic)], x=40, y=330)

    teri_b = karakter_bloklari("t")
    if tur in ("hatali", "cozum"):
        tb = Bloklar("tk")
        tb.b = teri_b
        tb.sayac = 100
        tb.zincir([tb.tus("right arrow"), tb.x_degistir(10)], x=40, y=170)
        tb.zincir([tb.tus("left arrow"), tb.x_degistir(-10)], x=40, y=260)

    hedefler = [
        sahne([dekor]),
        kukla("Musluk", [m_kapali, m_acik], mb.b, x=100, y=23, katman=1),
        kukla("Teri", [teri_k], teri_b, x=-150, y=-60, katman=3),
        kukla("Tera", [tera_k], karakter_bloklari("r"), x=-150, y=-60, katman=2, gorunur=False),
    ]
    yaz(f"hafta13_{tur}.sb3", hedefler, v)


if __name__ == "__main__":
    for t in ("baslangic", "hatali", "cozum"):
        hafta13(t)
