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


# ------------------------------------------------------------------ hafta 14: Dunden Yarina Isik
HABER_ADI = "düğmeye basıldı"
HABER_ID = "haberDugme"


def zaman_seridi() -> str:
    """Iki dekorda ortak: DUN, BUGUN, YARIN levhalari ve zaman oku."""
    p = ['<line x1="18" y1="52" x2="452" y2="52" stroke="#FFC72C" stroke-width="3" stroke-dasharray="8 6"/>',
         '<path d="M452 45 L466 52 L452 59 Z" fill="#FFC72C"/>']
    for x, yazi in ((65, "DÜN"), (170, "BUGÜN"), (420, "YARIN")):
        p.append(f'<rect x="{x - 44}" y="12" width="88" height="30" rx="15" fill="#215732" stroke="#FFC72C" stroke-width="3"/>')
        p.append(f'<text x="{x}" y="33" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="bold" '
                 f'fill="#FFFFFF" text-anchor="middle">{yazi}</text>')
    return "\n".join(p)


def masa() -> str:
    return ('<rect x="26" y="255" width="78" height="9" rx="2" fill="#8D6E63" stroke="#5D4037" stroke-width="2"/>'
            '<rect x="34" y="264" width="7" height="36" fill="#6D4C41"/><rect x="89" y="264" width="7" height="36" fill="#6D4C41"/>')


def dekor_evim() -> str:
    seritler = "".join(f'<rect x="{x}" y="0" width="20" height="300" fill="#2C3953"/>' for x in range(0, 480, 40))
    tahtalar = "".join(f'<line x1="0" y1="{y}" x2="480" y2="{y}" stroke="#4A382B" stroke-width="2"/>' for y in (315, 330, 345))
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
<rect width="480" height="360" fill="#25314A"/>
{seritler}
<rect x="245" y="78" width="90" height="90" rx="6" fill="#0E1A33" stroke="#8D6E63" stroke-width="6"/>
<line x1="290" y1="78" x2="290" y2="168" stroke="#8D6E63" stroke-width="4"/>
<line x1="245" y1="123" x2="335" y2="123" stroke="#8D6E63" stroke-width="4"/>
<circle cx="312" cy="100" r="11" fill="#FFF8D6"/><circle cx="317" cy="96" r="10" fill="#0E1A33"/>
<circle cx="262" cy="96" r="1.8" fill="#FFFFFF"/><circle cx="275" cy="146" r="1.5" fill="#FFFFFF"/><circle cx="318" cy="150" r="1.8" fill="#FFFFFF"/>
<rect x="438" y="172" width="42" height="128" fill="#5D4037" stroke="#3E2723" stroke-width="3"/>
<circle cx="446" cy="240" r="3.5" fill="#FFC72C"/>
<rect x="0" y="300" width="480" height="60" fill="#5A4535"/>
{tahtalar}
{masa()}
{zaman_seridi()}
</svg>"""


def dekor_okulum() -> str:
    karolar = "".join(f'<line x1="{x}" y1="300" x2="{x}" y2="360" stroke="#45514C" stroke-width="2"/>' for x in range(40, 480, 60))
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
<rect width="480" height="360" fill="#2E3D36"/>
<rect x="0" y="176" width="480" height="8" fill="#215732"/>
<rect x="0" y="184" width="480" height="4" fill="#FFC72C"/>
<rect x="232" y="76" width="108" height="78" rx="4" fill="#A1887F" stroke="#6D4C41" stroke-width="4"/>
<rect x="244" y="88" width="34" height="26" fill="#FFF8E1"/><rect x="288" y="90" width="40" height="30" fill="#E3F2FD"/>
<rect x="250" y="122" width="30" height="22" fill="#FFF59D"/><rect x="292" y="128" width="32" height="18" fill="#F8BBD0"/>
<rect x="438" y="172" width="42" height="128" fill="#3E5A4A" stroke="#1B3A27" stroke-width="3"/>
<rect x="444" y="182" width="30" height="16" rx="3" fill="#FFFFFF"/>
<text x="459" y="194" font-family="Arial, Helvetica, sans-serif" font-size="9" font-weight="bold" fill="#215732" text-anchor="middle">SINIF</text>
<circle cx="446" cy="240" r="3.5" fill="#FFC72C"/>
<rect x="0" y="300" width="480" height="60" fill="#56625C"/>
<line x1="0" y1="330" x2="480" y2="330" stroke="#45514C" stroke-width="2"/>
{karolar}
{masa()}
{zaman_seridi()}
</svg>"""


def mum(yanik: bool) -> str:
    alev = ""
    if yanik:
        alev = ('<circle cx="40" cy="34" r="32" fill="#FFE082" fill-opacity="0.28"/>'
                '<circle cx="40" cy="34" r="18" fill="#FFE082" fill-opacity="0.45"/>'
                '<path d="M40 16 C49 29 49 40 40 47 C31 40 31 29 40 16 Z" fill="#FFB300"/>'
                '<path d="M40 28 C44 35 44 40 40 44 C36 40 36 35 40 28 Z" fill="#FFF59D"/>')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="80" height="120" viewBox="0 0 80 120">
{alev}
<ellipse cx="40" cy="110" rx="28" ry="7" fill="#B0BEC5" stroke="#78909C" stroke-width="2"/>
<rect x="29" y="54" width="22" height="55" rx="3" fill="#FFF8E1" stroke="#D7CCA1" stroke-width="2"/>
<path d="M31 58 Q35 66 38 58 Q41 70 45 58" fill="none" stroke="#EADFC0" stroke-width="2"/>
<line x1="40" y1="54" x2="40" y2="45" stroke="#4E342E" stroke-width="2.5" stroke-linecap="round"/>
</svg>"""


DUGME = """<svg xmlns="http://www.w3.org/2000/svg" width="40" height="56" viewBox="0 0 40 56">
<rect x="3" y="3" width="34" height="50" rx="7" fill="#ECEFF1" stroke="#90A4AE" stroke-width="2.5"/>
<rect x="13" y="13" width="14" height="30" rx="4" fill="#FFFFFF" stroke="#90A4AE" stroke-width="2"/>
<rect x="15" y="15" width="10" height="13" rx="3" fill="#CFD8DC"/>
<circle cx="20" cy="8" r="1.6" fill="#90A4AE"/><circle cx="20" cy="48" r="1.6" fill="#90A4AE"/>
</svg>"""


def lamba(acik: bool) -> str:
    isik = ('<polygon points="26,64 84,64 106,190 4,190" fill="#FFE082" fill-opacity="0.28"/>'
            '<circle cx="55" cy="44" r="44" fill="#FFE082" fill-opacity="0.30"/>') if acik else ""
    abajur = "#FFF3C4" if acik else "#D7C4A0"
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="110" height="200" viewBox="0 0 110 200">
{isik}
<rect x="52" y="60" width="6" height="128" fill="#8D6E63"/>
<ellipse cx="55" cy="192" rx="30" ry="6" fill="#6D4C41"/>
<path d="M32 20 H78 L92 64 H18 Z" fill="{abajur}" stroke="#A1887F" stroke-width="3" stroke-linejoin="round"/>
</svg>"""


def akilli_lamba(acik: bool) -> str:
    isik = ('<polygon points="46,42 84,42 122,204 8,204" fill="#FFF59D" fill-opacity="0.30"/>'
            '<circle cx="65" cy="44" r="24" fill="#FFF176" fill-opacity="0.45"/>') if acik else ""
    ampul = "#FFF176" if acik else "#ECEFF1"
    led = "#43A047" if acik else "#E53935"
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="130" height="230" viewBox="0 0 130 230">
{isik}
<ellipse cx="65" cy="210" rx="60" ry="13" fill="#4DD0E1" fill-opacity="0.22" stroke="#80DEEA" stroke-width="2" stroke-dasharray="6 5"/>
<text x="65" y="214" font-family="Arial, Helvetica, sans-serif" font-size="9" font-weight="bold" fill="#B2EBF2" text-anchor="middle">SENSÖR ALANI</text>
<rect x="55" y="3" width="20" height="10" rx="3" fill="#78909C"/>
<path d="M35 14 H95 L88 40 H42 Z" fill="#B0BEC5" stroke="#546E7A" stroke-width="3" stroke-linejoin="round"/>
<path d="M47 40 Q65 60 83 40 Z" fill="{ampul}" stroke="#546E7A" stroke-width="2"/>
<circle cx="65" cy="26" r="6" fill="#37474F"/><circle cx="65" cy="26" r="2.6" fill="{led}"/>
</svg>"""


def hafta14(tur: str):
    """tur: baslangic | hatali | cozum"""
    v = Varliklar()
    evim = svg_kostum(v, "Evim", dekor_evim(), (240, 180))
    okulum = svg_kostum(v, "Okulum", dekor_okulum(), (240, 180))
    mum_s = svg_kostum(v, "sonuk", mum(False), (40, 60))
    mum_y = svg_kostum(v, "yanik", mum(True), (40, 60))
    dugme_k = svg_kostum(v, "dugme", DUGME, (20, 28))
    lamba_k = svg_kostum(v, "kapali", lamba(False), (55, 100))
    lamba_a = svg_kostum(v, "acik", lamba(True), (55, 100))
    akilli_k = svg_kostum(v, "kapali", akilli_lamba(False), (65, 115))
    akilli_a = svg_kostum(v, "acik", akilli_lamba(True), (65, 115))
    teri_k = png_kostum(v, "Teri", KARAKTER / "teri_300.png")
    tera_k = png_kostum(v, "Tera", KARAKTER / "tera_300.png")
    cozulmus = tur in ("hatali", "cozum")

    # Karakterler: yesil bayrakla baslangic yerine gider, ok tuslariyla yurur (13. haftada kodlanmisti, hazir).
    def karakter_bloklari(onek):
        b = Bloklar(onek)
        b.zincir([b.bayrak(), b.git(62, -68)], x=40, y=40)
        b.zincir([b.tus("right arrow"), b.x_degistir(10)], x=40, y=170)
        b.zincir([b.tus("left arrow"), b.x_degistir(-10)], x=40, y=260)
        return b.b

    # 1. gorev: mum
    mb = Bloklar("m")
    if cozulmus:
        mb.zincir([mb.tiklaninca(), mb.kilik("yanik"), mb.bekle(5), mb.kilik("sonuk")], x=40, y=40)

    # 2. gorev: dugmeli lamba. Haberi bekleyen sapka blok baslangicta hazir durur, haber adi menude gorunsun diye.
    db = Bloklar("d")
    if cozulmus:
        sal = db.blok("event_broadcast", inputs={"BROADCAST_INPUT": [1, [11, HABER_ADI, HABER_ID]]})
        db.zincir([db.tiklaninca(), sal], x=40, y=40)
    lb = Bloklar("l")
    alinca = lb.blok("event_whenbroadcastreceived", fields={"BROADCAST_OPTION": [HABER_ADI, HABER_ID]})
    if cozulmus:
        lb.zincir([alinca, lb.blok("looks_nextcostume")], x=40, y=40)
    else:
        lb.zincir([alinca], x=40, y=40)

    # 3. gorev: akilli lamba
    ab = Bloklar("a")
    if cozulmus:
        kural = ab.eger_degilse(ab.degiyor_mu("Teri"), ab.kilik("acik"), ab.kilik("kapali"))
        if tur == "hatali":
            ab.zincir([ab.bayrak(), ab.kilik("kapali"), kural], x=40, y=40)  # HATA: surekli tekrarla yok, sensor bir kez bakar
        else:
            ab.zincir([ab.bayrak(), ab.kilik("kapali"), ab.surekli(kural)], x=40, y=40)

    stage = sahne([evim, okulum])
    stage["broadcasts"] = {HABER_ID: HABER_ADI}
    hedefler = [
        stage,
        kukla("Mum", [mum_s, mum_y], mb.b, x=-175, y=-25, katman=1),
        kukla("Düğme", [dugme_k], db.b, x=-115, y=0, katman=2),
        kukla("Lamba", [lamba_k, lamba_a], lb.b, x=-30, y=-25, katman=3),
        kukla("Akıllı Lamba", [akilli_k, akilli_a], ab.b, x=178, y=-17, katman=4),
        kukla("Teri", [teri_k], karakter_bloklari("t"), x=62, y=-68, katman=6, boyut=70),
        kukla("Tera", [tera_k], karakter_bloklari("r"), x=62, y=-68, katman=5, boyut=70, gorunur=False),
    ]
    yaz(f"hafta14_{tur}.sb3", hedefler, v)


if __name__ == "__main__":
    for t in ("baslangic", "hatali", "cozum"):
        hafta13(t)
        hafta14(t)
