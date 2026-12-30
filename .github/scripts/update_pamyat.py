#!/usr/bin/env python3
"""Розділ «Пам'ятаємо»: data/pamyat.json і фото в img/pamyat — за порталом vilnohirsk-memory.site.

Беремо лише ім'я, дати, звання чи посаду — і портрет. Самих життєписів не копіюємо: із сайту на них веде посилання.

Сторінка порталу — застосунок: список людей лежить у його файлі /static/js/main.<версія>.js. Чужий код не
запускаємо, лише читаємо з нього список. Назви змінних у ньому міняються з кожною збіркою, тому шукаємо за виглядом.

Захисти:
  • список не прочитався, став замалий або за раз зникло понад MAX_GONE людей — нічого не міняємо, запуск падає;
  • у когось одного дані не схожі на правду (дати, ім'я) або не відкрилось фото — його попередній запис лишаємо як був;
  • портал не відповідає — спокійно чекаємо наступного запуску: дані на сайті лишаються.

Запуск:  update_pamyat.py [--js файл] [--data data/pamyat.json] [--img img/pamyat] [--dry-run]
Код виходу: 0 — готово, 1 — помилка, 10 — є нові фото, а Pillow чи OpenCV ще не встановлено (нічого не записано).
"""
import argparse
import datetime as dt
import io
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

SITE = "https://vilnohirsk-memory.site/"
USER_AGENT = "Mozilla/5.0 (compatible; daily-update-bot/1.0)"
MIN_PEOPLE = 100
MAX_GONE = 3
NEED_PHOTO_LIBS = 10


def fail(text):
    print(f"::error::{text}")
    raise SystemExit(1)


class Offline(Exception):
    """Портал не відповідає — тимчасово, наступний запуск спробує знову."""


def get(path=""):
    url = SITE + urllib.parse.quote(path, safe="/%")
    for pause in (0, 5, 20):
        time.sleep(pause)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": USER_AGENT}), timeout=60) as r:
                return r.read()
        except OSError as e:
            error = e
    raise Offline(f"{url} — {error}")


# ---- Список людей із коду сторінки ----
def read_people(js):
    media = dict(re.findall(r'([A-Za-z_$][\w$]*)=[\w$]+\.p\+"(static/media/[^"]+)"', js))
    start = re.search(r'\[\{id:"?\d+"?,name:"', js)
    if not start:
        fail("Список людей у коді порталу не знайдено — сторінку, мабуть, переробили")
    people, _ = value(js, start.start())
    for x in people:
        for k in list(x):
            x[k] = [ref(v, media) for v in x[k]] if isinstance(x[k], list) else ref(x[k], media)
    return people


def ref(v, media):
    return media.get(v[1:], v) if isinstance(v, str) and v.startswith("#") else v


def skip(s, p):
    while s[p] in " \n\r\t":
        p += 1
    return p


def value(s, p):
    """Одне значення JavaScript, починаючи з місця p: рядок, список, об'єкт; решта (назви змінних, числа) — «#назва»."""
    p = skip(s, p)
    c = s[p]
    if c == "[":
        out, p = [], skip(s, p + 1)
        while s[p] != "]":
            if s[p] != ",":
                v, p = value(s, p)
                out.append(v)
            p = skip(s, p)
            if s[p] == ",":
                p = skip(s, p + 1)
        return out, p + 1
    if c == "{":
        out, p = {}, skip(s, p + 1)
        while s[p] != "}":
            m = re.compile(r'"?([\w$]+)"?\s*:').match(s, p)
            if not m:
                fail("Запис у списку порталу не розібрався")
            out[m[1]], p = value(s, m.end())
            p = skip(s, p)
            if s[p] == ",":
                p = skip(s, p + 1)
        return out, p + 1
    if c in "\"'`":
        out, p = [], p + 1
        while s[p] != c:
            if s[p] != "\\":
                out.append(s[p])
                p += 1
            elif s[p + 1] in "ux":
                n = 4 if s[p + 1] == "u" else 2
                out.append(chr(int(s[p + 2:p + 2 + n], 16)))
                p += 2 + n
            else:
                out.append({"n": "\n", "t": "\t", "r": "\r"}.get(s[p + 1], s[p + 1]))
                p += 2
        return "".join(out), p + 1
    m = re.compile(r'[\w$]+\.p\+"([^"]+)"').match(s, p)
    if m:
        return m[1], m.end()
    m = re.compile(r'[-\w$.+!]+(?:\("[^"]*"\))?').match(s, p)
    if not m:
        fail("Значення у списку порталу не розібралось")
    return "#" + m[0], m.end()


# ---- Відомості про людину ----
def clean(text):
    return re.sub(r"\s+", " ", str(text or "").replace("\u00a0", " ").replace("\u0301", "")).strip()


def title(word):
    return "-".join(w[:1].upper() + w[1:].lower() for w in word.split("-"))


def day(text):
    d, m, y = map(int, text.split("."))
    return dt.date(y, m, d)


def rank(text):
    text = clean(text).strip(" .")
    text = re.sub(r",(?=\S)", ", ", re.sub(r"(?<=\w)- (?=\w)", "-", text))
    return text[:1].upper() + text[1:]


def person(x):
    pid = int(str(x["id"]).lstrip("#"))
    words = clean(x["name"]).strip(" .").split(" ")
    sur = [w for w in words if len(w) > 1 and w == w.upper()]
    given = [w for w in words if w not in sur]
    dates = re.findall(r"\d{1,2}\.\d{1,2}\.\d{4}", x["date"])
    photo = re.fullmatch(r"static/media/.+\.([0-9a-f]{8,})\.(\w+)", str(x["photo"]))
    if len(words) < 2 or len(sur) != 1 or not given or len(dates) != 2 or not photo:
        raise ValueError("ім'я, дати чи фото не схожі на звичайні")
    born, died = map(day, dates)
    if not (dt.date(1940, 1, 1) < born and dt.date(2014, 1, 1) <= died <= dt.date.today() + dt.timedelta(1) and 17 <= (died - born).days / 365.25 <= 80):
        raise ValueError(f"дати не схожі на правду: {x['date']}")
    out = {"id": pid, "i": title(given[0]), "o": " ".join(map(title, given[1:])), "p": title(sur[0]), "b": born.isoformat(), "d": died.isoformat(),
           "r": rank(x.get("position")), "f": f"{pid}-{photo[1][:6]}"}
    return {k: v for k, v in out.items() if v != ""}, x["photo"]


# ---- Фото: картка 4:5, маленьке з обличчям для найближчих роковин, велике для вікна ----
def photos(raw, name, folder):
    from PIL import Image, ImageOps
    import cv2
    import numpy as np
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    w, h = im.size
    gray = cv2.equalizeHist(cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2GRAY))
    side = max(24, w // 14)
    found = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml").detectMultiScale(gray, 1.08, 7, minSize=(side, side))
    # Обличчя — у верхніх двох третинах знімка; камуфляж іноді схожий на обличчя, тому беремо найбільше з верхніх
    faces = [f for f in found if f[1] + f[3] / 2 < h * 0.66]
    fx, fy, fw = w / 2, min(h, w * 1.25) * 0.38, 0
    if faces:
        x, y, a, b = max(faces, key=lambda f: f[2])
        fx, fy, fw = x + a / 2, y + b / 2, a

    def crop(cw, at):
        cw = min(cw, w, h * 0.8)
        ch = cw * 1.25
        x0, y0 = max(0, min(w - cw, fx - cw / 2)), max(0, min(h - ch, fy - ch * at))
        return im.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch)))

    folder.mkdir(parents=True, exist_ok=True)
    save = lambda img, suffix, q: img.save(folder / f"{name}{suffix}.jpg", "JPEG", quality=q, progressive=True, optimize=True)
    near = 0 < fw * 4.4 < w  # знятий на повен зріст — наближаємо, у вікні видно весь знімок
    save(crop(max(fw * 4.4, 400) if near else w, 0.33 if near else 0.36).resize((400, 500), Image.LANCZOS), "", 76)
    save((crop(max(fw * 2.35, 120), 0.46) if fw else crop(w, 0.36)).resize((240, 300), Image.LANCZOS), "-m", 76)
    big = im.copy()
    big.thumbnail((900, 900), Image.LANCZOS)
    save(big, "-b", 78)
    return bool(fw)


def ratio(path):
    """Висота великого фото до ширини — із заголовка JPEG: сторінка тримає для фото місце ще до завантаження."""
    b, p = path.read_bytes(), 2
    while b[p] == 0xFF:
        if b[p + 1] in (0xC0, 0xC1, 0xC2):
            return round(int.from_bytes(b[p + 5:p + 7], "big") / int.from_bytes(b[p + 7:p + 9], "big"), 3)
        p += 2 + int.from_bytes(b[p + 2:p + 4], "big")
    raise ValueError(f"незвичний JPEG: {path.name}")


def dump(people):
    return '{"people":[\n' + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in people) + "\n]}\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--js")
    ap.add_argument("--data", default="data/pamyat.json")
    ap.add_argument("--img", default="img/pamyat")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    data, folder = Path(a.data), Path(a.img)
    old = {x["id"]: x for x in json.loads(data.read_text("utf-8"))["people"]} if data.exists() else {}
    if a.js:
        js = Path(a.js).read_text("utf-8")
    else:
        page = get().decode("utf-8", "replace")
        main_js = re.search(r'src="/?(static/js/main\.[0-9a-f]+\.js)"', page)
        if not main_js:
            fail("На сторінці порталу немає файла зі списком людей — її, мабуть, переробили")
        js = get(main_js[1]).decode("utf-8")
    people, sources = {}, {}
    for x in read_people(js):
        try:
            p, src = person(x)
            people[p["id"]], sources[p["id"]] = p, src
        except (KeyError, ValueError, TypeError) as e:
            pid = re.sub(r"\D", "", str(x.get("id", ""))) if isinstance(x, dict) else ""
            print(f"::warning::Запис № {pid or '?'} пропущено: {e}")
            if pid and int(pid) in old:
                people[int(pid)] = old[int(pid)]
    gone = [i for i in old if i not in people]
    if len(people) < MIN_PEOPLE or len(gone) > MAX_GONE:
        fail(f"Підозріло: у списку {len(people)}, зникло {len(gone)} — нічого не міняю")
    rows = sorted(people.values(), key=lambda x: x["id"])
    fresh = [x for x in rows if x["id"] in sources and not all((folder / f"{x['f']}{s}.jpg").exists() for s in ("", "-m", "-b"))]
    print(f"Людей {len(rows)}, нових {len([i for i in people if i not in old])}, зникло {len(gone)}, без фото {len(fresh)}")
    if a.dry_run:
        print(dump(rows))
        return
    if fresh:
        try:
            import cv2  # noqa: F401
            import PIL  # noqa: F401
        except ImportError:
            raise SystemExit(NEED_PHOTO_LIBS)
        for x in fresh:
            try:
                face = photos(get(sources[x["id"]]), x["f"], folder)
                print(f"::notice::Фото № {x['id']}: обличчя {'знайдено' if face else 'не знайдено — кадр від верху'}")
            except Exception as e:  # людину покажемо, коли фото відкриється
                print(f"::warning::Фото № {x['id']} не вдалося: {e}")
                rows = sorted([z for z in rows if z["id"] != x["id"]] + [old[i] for i in old if i == x["id"]], key=lambda z: z["id"])
    for x in rows:
        x["k"] = ratio(folder / f"{x['f']}-b.jpg")
    keep = {x["f"] for x in rows}
    for p in folder.glob("*.jpg"):
        if re.sub(r"-[mb]$", "", p.stem) not in keep:
            p.unlink()
    if not data.exists() or data.read_text("utf-8") != dump(rows):
        data.write_text(dump(rows), "utf-8")


if __name__ == "__main__":
    try:
        main()
    except Offline as e:
        print(f"::warning::Портал не відповідає: {e}")
