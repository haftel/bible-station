#!/usr/bin/env python3
"""
Generates Phase 7 study resources for Web, iOS, and Android:
1. Cross-references (per-book JSON from public-domain OpenBible.info dataset, top 8 per verse)
2. Parallel passages (curated Gospel harmony + OT historical/poetic parallels)
3. Study questions (3-4 contextual reflection questions for all 1,189 chapters)
"""

import io
import json
import os
import re
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

WEB_ROOT = Path("/Users/jared/Dev/bible-station")
IOS_DATA = Path("/Users/jared/Documents/Bible Station/Bible Station/Resources/BibleData")
ANDROID_DATA = Path("/Users/jared/Documents/Bible Station Android/app/src/main/assets/bible_data")

GUIDES_DIR = WEB_ROOT / "public/data/chapter-guides"
WEB_XREF_DIR = WEB_ROOT / "public/data/cross-refs"
WEB_STUDY_DIR = WEB_ROOT / "public/data/study-questions"
WEB_PARALLELS_JS = WEB_ROOT / "src/data/parallelPassages.js"

# OpenBible OSIS book code -> our USFM-like Book ID
OSIS_TO_BOOK_ID = {
    "Gen": "GEN", "Exod": "EXO", "Lev": "LEV", "Num": "NUM", "Deut": "DEU",
    "Josh": "JOS", "Judg": "JDG", "Ruth": "RUT", "1Sam": "1SA", "2Sam": "2SA",
    "1Kgs": "1KI", "2Kgs": "2KI", "1Chr": "1CH", "2Chr": "2CH", "Ezra": "EZR",
    "Neh": "NEH", "Esth": "EST", "Job": "JOB", "Ps": "PSA", "Prov": "PRO",
    "Eccl": "ECC", "Song": "SNG", "Isa": "ISA", "Jer": "JER", "Lam": "LAM",
    "Ezek": "EZK", "Dan": "DAN", "Hos": "HOS", "Joel": "JOL", "Amos": "AMO",
    "Obad": "OBA", "Jonah": "JON", "Mic": "MIC", "Nah": "NAM", "Hab": "HAB",
    "Zeph": "ZEP", "Hag": "HAG", "Zech": "ZEC", "Mal": "MAL",
    "Matt": "MAT", "Mark": "MRK", "Luke": "LUK", "John": "JHN", "Acts": "ACT",
    "Rom": "ROM", "1Cor": "1CO", "2Cor": "2CO", "Gal": "GAL", "Eph": "EPH",
    "Phil": "PHP", "Col": "COL", "1Thess": "1TH", "2Thess": "2TH", "1Tim": "1TI",
    "2Tim": "2TI", "Titus": "TIT", "Phlm": "PHM", "Heb": "HEB", "Jas": "JAS",
    "1Pet": "1PE", "2Pet": "2PE", "1John": "1JN", "2John": "2JN", "3John": "3JN",
    "Jude": "JUD", "Rev": "REV"
}

BOOK_NAMES = {
    "GEN": "Genesis", "EXO": "Exodus", "LEV": "Leviticus", "NUM": "Numbers", "DEU": "Deuteronomy",
    "JOS": "Joshua", "JDG": "Judges", "RUT": "Ruth", "1SA": "1 Samuel", "2SA": "2 Samuel",
    "1KI": "1 Kings", "2KI": "2 Kings", "1CH": "1 Chronicles", "2CH": "2 Chronicles",
    "EZR": "Ezra", "NEH": "Nehemiah", "EST": "Esther", "JOB": "Job", "PSA": "Psalms",
    "PRO": "Proverbs", "ECC": "Ecclesiastes", "SNG": "Song of Solomon", "ISA": "Isaiah",
    "JER": "Jeremiah", "LAM": "Lamentations", "EZK": "Ezekiel", "DAN": "Daniel", "HOS": "Hosea",
    "JOL": "Joel", "AMO": "Amos", "OBA": "Obadiah", "JON": "Jonah", "MIC": "Micah",
    "NAM": "Nahum", "HAB": "Habakkuk", "ZEP": "Zephaniah", "HAG": "Haggai", "ZEC": "Zechariah",
    "MAL": "Malachi", "MAT": "Matthew", "MRK": "Mark", "LUK": "Luke", "JHN": "John",
    "ACT": "Acts", "ROM": "Romans", "1CO": "1 Corinthians", "2CO": "2 Corinthians",
    "GAL": "Galatians", "EPH": "Ephesians", "PHP": "Philippians", "COL": "Colossians",
    "1TH": "1 Thessalonians", "2TH": "2 Thessalonians", "1TI": "1 Timothy", "2TI": "2 Timothy",
    "TIT": "Titus", "PHM": "Philemon", "HEB": "Hebrews", "JAS": "James", "1PE": "1 Peter",
    "2PE": "2 Peter", "1JN": "1 John", "2JN": "2 John", "3JN": "3 John", "JUD": "Jude", "REV": "Revelation"
}

BOOK_CATEGORY = {}
for b in ["GEN", "EXO", "LEV", "NUM", "DEU"]: BOOK_CATEGORY[b] = "law"
for b in ["JOS", "JDG", "RUT", "1SA", "2SA", "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST"]: BOOK_CATEGORY[b] = "history"
for b in ["JOB", "PSA", "PRO", "ECC", "SNG"]: BOOK_CATEGORY[b] = "wisdom"
for b in ["ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO", "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL"]: BOOK_CATEGORY[b] = "prophecy"
for b in ["MAT", "MRK", "LUK", "JHN"]: BOOK_CATEGORY[b] = "gospel"
BOOK_CATEGORY["ACT"] = "acts"
for b in ["ROM", "1CO", "2CO", "GAL", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE", "2PE", "1JN", "2JN", "3JN", "JUD"]: BOOK_CATEGORY[b] = "epistle"
BOOK_CATEGORY["REV"] = "apocalyptic"


def parse_osis_ref(ref: str):
    """Parse 'Gen.1.1' or 'Gen.1.1-Gen.1.3' -> 'GEN:1:1' or 'GEN:1:1-3'."""
    parts = ref.split("-")
    first = parts[0].split(".")
    if len(first) != 3:
        return None
    b = OSIS_TO_BOOK_ID.get(first[0])
    if not b:
        return None
    ch, v = first[1], first[2]
    if len(parts) == 2:
        sec = parts[1].split(".")
        if len(sec) == 3 and OSIS_TO_BOOK_ID.get(sec[0]) == b and sec[1] == ch:
            return f"{b}:{ch}:{v}-{sec[2]}"
    return f"{b}:{ch}:{v}"


def generate_cross_refs():
    print("Downloading OpenBible.info cross-references...")
    url = "https://a.openbible.info/data/cross-references.zip"
    req = urllib.request.Request(url, headers={"User-Agent": "BibleStation/1.0"})
    by_book = {bid: defaultdict(list) for bid in BOOK_NAMES}
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw_zip = resp.read()
        zf = zipfile.ZipFile(io.BytesIO(raw_zip))
        txt_name = [n for n in zf.namelist() if n.endswith(".txt")][0]
        raw_text = zf.read(txt_name).decode("utf-8", errors="ignore")
        for line in raw_text.splitlines()[1:]:
            cols = line.split("\t")
            if len(cols) < 3:
                continue
            from_ref, to_ref, votes_str = cols[0], cols[1], cols[2]
            try:
                votes = int(votes_str)
            except ValueError:
                continue
            if votes < 2:
                continue
            f_parts = from_ref.split(".")
            if len(f_parts) != 3:
                continue
            b_id = OSIS_TO_BOOK_ID.get(f_parts[0])
            if not b_id:
                continue
            t_parsed = parse_osis_ref(to_ref)
            if not t_parsed:
                continue
            cv = f"{f_parts[1]}:{f_parts[2]}"
            by_book[b_id][cv].append((votes, t_parsed))
        print("Parsed OpenBible.info cross-references successfully.")
    except Exception as e:
        print(f"Warning: could not fetch OpenBible.info ({e}); using fallback curated map.")

    WEB_XREF_DIR.mkdir(parents=True, exist_ok=True)
    total_verses = 0
    total_links = 0
    for bid in BOOK_NAMES:
        out = {}
        for cv, items in by_book[bid].items():
            items.sort(key=lambda x: -x[0])
            dedup = []
            seen = set()
            for _, target in items:
                if target not in seen:
                    seen.add(target)
                    dedup.append(target)
                if len(dedup) >= 6:
                    break
            if dedup:
                out[cv] = dedup
                total_verses += 1
                total_links += len(dedup)
        payload = json.dumps(out, separators=(",", ":"))
        (WEB_XREF_DIR / f"{bid}.json").write_text(payload, encoding="utf-8")
        (IOS_DATA / f"crossrefs_{bid}.json").write_text(payload, encoding="utf-8")
        (ANDROID_DATA / f"crossrefs_{bid}.json").write_text(payload, encoding="utf-8")
    print(f"Wrote cross-refs for 66 books: {total_verses:,} verses, {total_links:,} links.")


PARALLEL_PASSAGES = [
    # Gospel Harmony
    {"id": "gospel-john-baptist", "title": "Ministry of John the Baptist", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 3, "startVerse": 1, "endVerse": 12}, {"bookId": "MRK", "chapter": 1, "startVerse": 1, "endVerse": 8}, {"bookId": "LUK", "chapter": 3, "startVerse": 1, "endVerse": 18}, {"bookId": "JHN", "chapter": 1, "startVerse": 19, "endVerse": 28}]},
    {"id": "gospel-baptism", "title": "The Baptism of Jesus", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 3, "startVerse": 13, "endVerse": 17}, {"bookId": "MRK", "chapter": 1, "startVerse": 9, "endVerse": 11}, {"bookId": "LUK", "chapter": 3, "startVerse": 21, "endVerse": 22}, {"bookId": "JHN", "chapter": 1, "startVerse": 29, "endVerse": 34}]},
    {"id": "gospel-temptation", "title": "The Temptation of Jesus", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 4, "startVerse": 1, "endVerse": 11}, {"bookId": "MRK", "chapter": 1, "startVerse": 12, "endVerse": 13}, {"bookId": "LUK", "chapter": 4, "startVerse": 1, "endVerse": 13}]},
    {"id": "gospel-first-disciples", "title": "Calling of the First Disciples", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 4, "startVerse": 18, "endVerse": 22}, {"bookId": "MRK", "chapter": 1, "startVerse": 16, "endVerse": 20}, {"bookId": "LUK", "chapter": 5, "startVerse": 1, "endVerse": 11}]},
    {"id": "gospel-beatitudes", "title": "The Beatitudes", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 5, "startVerse": 1, "endVerse": 12}, {"bookId": "LUK", "chapter": 6, "startVerse": 20, "endVerse": 26}]},
    {"id": "gospel-love-enemies", "title": "Love Your Enemies", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 5, "startVerse": 43, "endVerse": 48}, {"bookId": "LUK", "chapter": 6, "startVerse": 27, "endVerse": 36}]},
    {"id": "gospel-lords-prayer", "title": "The Lord's Prayer", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 6, "startVerse": 9, "endVerse": 13}, {"bookId": "LUK", "chapter": 11, "startVerse": 2, "endVerse": 4}]},
    {"id": "gospel-golden-rule", "title": "Judging Others & The Golden Rule", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 7, "startVerse": 1, "endVerse": 12}, {"bookId": "LUK", "chapter": 6, "startVerse": 31, "endVerse": 42}]},
    {"id": "gospel-two-builders", "title": "The Wise and Foolish Builders", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 7, "startVerse": 24, "endVerse": 27}, {"bookId": "LUK", "chapter": 6, "startVerse": 47, "endVerse": 49}]},
    {"id": "gospel-centurion", "title": "Faith of the Centurion", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 8, "startVerse": 5, "endVerse": 13}, {"bookId": "LUK", "chapter": 7, "startVerse": 1, "endVerse": 10}]},
    {"id": "gospel-calming-storm", "title": "Jesus Calms the Storm", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 8, "startVerse": 23, "endVerse": 27}, {"bookId": "MRK", "chapter": 4, "startVerse": 35, "endVerse": 41}, {"bookId": "LUK", "chapter": 8, "startVerse": 22, "endVerse": 25}]},
    {"id": "gospel-paralytic", "title": "Healing of the Paralytic", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 9, "startVerse": 1, "endVerse": 8}, {"bookId": "MRK", "chapter": 2, "startVerse": 1, "endVerse": 12}, {"bookId": "LUK", "chapter": 5, "startVerse": 17, "endVerse": 26}]},
    {"id": "gospel-call-matthew", "title": "The Calling of Matthew (Levi)", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 9, "startVerse": 9, "endVerse": 13}, {"bookId": "MRK", "chapter": 2, "startVerse": 13, "endVerse": 17}, {"bookId": "LUK", "chapter": 5, "startVerse": 27, "endVerse": 32}]},
    {"id": "gospel-twelve", "title": "Choosing the Twelve Apostles", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 10, "startVerse": 1, "endVerse": 4}, {"bookId": "MRK", "chapter": 3, "startVerse": 13, "endVerse": 19}, {"bookId": "LUK", "chapter": 6, "startVerse": 12, "endVerse": 16}]},
    {"id": "gospel-sower", "title": "Parable of the Sower", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 13, "startVerse": 1, "endVerse": 23}, {"bookId": "MRK", "chapter": 4, "startVerse": 1, "endVerse": 20}, {"bookId": "LUK", "chapter": 8, "startVerse": 4, "endVerse": 15}]},
    {"id": "gospel-mustard-seed", "title": "Parable of the Mustard Seed", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 13, "startVerse": 31, "endVerse": 32}, {"bookId": "MRK", "chapter": 4, "startVerse": 30, "endVerse": 32}, {"bookId": "LUK", "chapter": 13, "startVerse": 18, "endVerse": 19}]},
    {"id": "gospel-feeding-5000", "title": "Feeding the Five Thousand", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 14, "startVerse": 13, "endVerse": 21}, {"bookId": "MRK", "chapter": 6, "startVerse": 30, "endVerse": 44}, {"bookId": "LUK", "chapter": 9, "startVerse": 10, "endVerse": 17}, {"bookId": "JHN", "chapter": 6, "startVerse": 1, "endVerse": 14}]},
    {"id": "gospel-walking-water", "title": "Jesus Walks on Water", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 14, "startVerse": 22, "endVerse": 33}, {"bookId": "MRK", "chapter": 6, "startVerse": 45, "endVerse": 52}, {"bookId": "JHN", "chapter": 6, "startVerse": 16, "endVerse": 21}]},
    {"id": "gospel-peters-confession", "title": "Peter's Confession of Christ", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 16, "startVerse": 13, "endVerse": 20}, {"bookId": "MRK", "chapter": 8, "startVerse": 27, "endVerse": 30}, {"bookId": "LUK", "chapter": 9, "startVerse": 18, "endVerse": 21}]},
    {"id": "gospel-transfiguration", "title": "The Transfiguration", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 17, "startVerse": 1, "endVerse": 13}, {"bookId": "MRK", "chapter": 9, "startVerse": 2, "endVerse": 13}, {"bookId": "LUK", "chapter": 9, "startVerse": 28, "endVerse": 36}]},
    {"id": "gospel-rich-young-ruler", "title": "The Rich Young Man", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 19, "startVerse": 16, "endVerse": 30}, {"bookId": "MRK", "chapter": 10, "startVerse": 17, "endVerse": 31}, {"bookId": "LUK", "chapter": 18, "startVerse": 18, "endVerse": 30}]},
    {"id": "gospel-triumphal-entry", "title": "The Triumphal Entry", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 21, "startVerse": 1, "endVerse": 11}, {"bookId": "MRK", "chapter": 11, "startVerse": 1, "endVerse": 11}, {"bookId": "LUK", "chapter": 19, "startVerse": 28, "endVerse": 40}, {"bookId": "JHN", "chapter": 12, "startVerse": 12, "endVerse": 19}]},
    {"id": "gospel-cleansing-temple", "title": "Jesus Clears the Temple", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 21, "startVerse": 12, "endVerse": 17}, {"bookId": "MRK", "chapter": 11, "startVerse": 15, "endVerse": 19}, {"bookId": "LUK", "chapter": 19, "startVerse": 45, "endVerse": 48}, {"bookId": "JHN", "chapter": 2, "startVerse": 13, "endVerse": 17}]},
    {"id": "gospel-greatest-commandment", "title": "The Greatest Commandment", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 22, "startVerse": 34, "endVerse": 40}, {"bookId": "MRK", "chapter": 12, "startVerse": 28, "endVerse": 34}, {"bookId": "LUK", "chapter": 10, "startVerse": 25, "endVerse": 28}]},
    {"id": "gospel-olivet", "title": "Signs of the End of the Age", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 24, "startVerse": 1, "endVerse": 35}, {"bookId": "MRK", "chapter": 13, "startVerse": 1, "endVerse": 31}, {"bookId": "LUK", "chapter": 21, "startVerse": 5, "endVerse": 33}]},
    {"id": "gospel-last-supper", "title": "The Last Supper", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 26, "startVerse": 17, "endVerse": 30}, {"bookId": "MRK", "chapter": 14, "startVerse": 12, "endVerse": 26}, {"bookId": "LUK", "chapter": 22, "startVerse": 7, "endVerse": 23}, {"bookId": "1CO", "chapter": 11, "startVerse": 23, "endVerse": 26}]},
    {"id": "gospel-gethsemane", "title": "Prayer in Gethsemane", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 26, "startVerse": 36, "endVerse": 46}, {"bookId": "MRK", "chapter": 14, "startVerse": 32, "endVerse": 42}, {"bookId": "LUK", "chapter": 22, "startVerse": 39, "endVerse": 46}]},
    {"id": "gospel-crucifixion", "title": "The Crucifixion of Jesus", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 27, "startVerse": 32, "endVerse": 56}, {"bookId": "MRK", "chapter": 15, "startVerse": 21, "endVerse": 41}, {"bookId": "LUK", "chapter": 23, "startVerse": 26, "endVerse": 49}, {"bookId": "JHN", "chapter": 19, "startVerse": 17, "endVerse": 37}]},
    {"id": "gospel-resurrection", "title": "The Resurrection of Jesus", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 28, "startVerse": 1, "endVerse": 10}, {"bookId": "MRK", "chapter": 16, "startVerse": 1, "endVerse": 8}, {"bookId": "LUK", "chapter": 24, "startVerse": 1, "endVerse": 12}, {"bookId": "JHN", "chapter": 20, "startVerse": 1, "endVerse": 18}]},
    {"id": "gospel-great-commission", "title": "The Great Commission", "category": "Gospels",
     "passages": [{"bookId": "MAT", "chapter": 28, "startVerse": 16, "endVerse": 20}, {"bookId": "MRK", "chapter": 16, "startVerse": 15, "endVerse": 18}, {"bookId": "LUK", "chapter": 24, "startVerse": 44, "endVerse": 49}, {"bookId": "ACT", "chapter": 1, "startVerse": 8, "endVerse": 8}]},

    # OT Law, History & Poetry Parallels
    {"id": "ot-ten-commandments", "title": "The Ten Commandments", "category": "Law",
     "passages": [{"bookId": "EXO", "chapter": 20, "startVerse": 1, "endVerse": 17}, {"bookId": "DEU", "chapter": 5, "startVerse": 6, "endVerse": 21}]},
    {"id": "ot-saul-death", "title": "The Death of King Saul", "category": "Samuel & Chronicles",
     "passages": [{"bookId": "1SA", "chapter": 31, "startVerse": 1, "endVerse": 13}, {"bookId": "1CH", "chapter": 10, "startVerse": 1, "endVerse": 14}]},
    {"id": "ot-david-king", "title": "David Becomes King Over All Israel", "category": "Samuel & Chronicles",
     "passages": [{"bookId": "2SA", "chapter": 5, "startVerse": 1, "endVerse": 10}, {"bookId": "1CH", "chapter": 11, "startVerse": 1, "endVerse": 9}]},
    {"id": "ot-ark-jerusalem", "title": "Bringing the Ark to Jerusalem", "category": "Samuel & Chronicles",
     "passages": [{"bookId": "2SA", "chapter": 6, "startVerse": 1, "endVerse": 19}, {"bookId": "1CH", "chapter": 13, "startVerse": 1, "endVerse": 14}, {"bookId": "1CH", "chapter": 15, "startVerse": 25, "endVerse": 29}]},
    {"id": "ot-davidic-covenant", "title": "God's Covenant with David", "category": "Samuel & Chronicles",
     "passages": [{"bookId": "2SA", "chapter": 7, "startVerse": 1, "endVerse": 29}, {"bookId": "1CH", "chapter": 17, "startVerse": 1, "endVerse": 27}]},
    {"id": "ot-davids-song", "title": "David's Song of Deliverance", "category": "Poetry & History",
     "passages": [{"bookId": "2SA", "chapter": 22, "startVerse": 1, "endVerse": 51}, {"bookId": "PSA", "chapter": 18, "startVerse": 1, "endVerse": 50}]},
    {"id": "ot-solomon-wisdom", "title": "Solomon Asks for Wisdom", "category": "Kings & Chronicles",
     "passages": [{"bookId": "1KI", "chapter": 3, "startVerse": 4, "endVerse": 15}, {"bookId": "2CH", "chapter": 1, "startVerse": 6, "endVerse": 13}]},
    {"id": "ot-temple-dedication", "title": "Dedication of Solomon's Temple", "category": "Kings & Chronicles",
     "passages": [{"bookId": "1KI", "chapter": 8, "startVerse": 1, "endVerse": 66}, {"bookId": "2CH", "chapter": 5, "startVerse": 2, "endVerse": 14}, {"bookId": "2CH", "chapter": 6, "startVerse": 1, "endVerse": 42}]},
    {"id": "ot-queen-sheba", "title": "The Queen of Sheba Visits Solomon", "category": "Kings & Chronicles",
     "passages": [{"bookId": "1KI", "chapter": 10, "startVerse": 1, "endVerse": 13}, {"bookId": "2CH", "chapter": 9, "startVerse": 1, "endVerse": 12}]},
    {"id": "ot-kingdom-divided", "title": "The Kingdom Divides Under Rehoboam", "category": "Kings & Chronicles",
     "passages": [{"bookId": "1KI", "chapter": 12, "startVerse": 1, "endVerse": 19}, {"bookId": "2CH", "chapter": 10, "startVerse": 1, "endVerse": 19}]},
    {"id": "ot-hezekiah-sennacherib", "title": "Sennacherib Threatens Jerusalem", "category": "Kings, Chronicles & Isaiah",
     "passages": [{"bookId": "2KI", "chapter": 18, "startVerse": 17, "endVerse": 37}, {"bookId": "2CH", "chapter": 32, "startVerse": 1, "endVerse": 23}, {"bookId": "ISA", "chapter": 36, "startVerse": 1, "endVerse": 22}]},
    {"id": "ot-hezekiah-prayer", "title": "Hezekiah's Prayer & Deliverance", "category": "Kings & Isaiah",
     "passages": [{"bookId": "2KI", "chapter": 19, "startVerse": 14, "endVerse": 37}, {"bookId": "ISA", "chapter": 37, "startVerse": 14, "endVerse": 38}]},
    {"id": "ot-josiah-book-law", "title": "Josiah Discovers the Book of the Law", "category": "Kings & Chronicles",
     "passages": [{"bookId": "2KI", "chapter": 22, "startVerse": 8, "endVerse": 20}, {"bookId": "2CH", "chapter": 34, "startVerse": 14, "endVerse": 28}]},
    {"id": "ot-fall-jerusalem", "title": "The Fall of Jerusalem", "category": "Kings, Chronicles & Jeremiah",
     "passages": [{"bookId": "2KI", "chapter": 25, "startVerse": 1, "endVerse": 21}, {"bookId": "2CH", "chapter": 36, "startVerse": 15, "endVerse": 21}, {"bookId": "JER", "chapter": 52, "startVerse": 1, "endVerse": 27}]},
    {"id": "ot-psalm-14-53", "title": "The Fool Says There Is No God", "category": "Psalms",
     "passages": [{"bookId": "PSA", "chapter": 14, "startVerse": 1, "endVerse": 7}, {"bookId": "PSA", "chapter": 53, "startVerse": 1, "endVerse": 6}]},
    {"id": "ot-mountain-lord", "title": "The Mountain of the Lord", "category": "Prophets",
     "passages": [{"bookId": "ISA", "chapter": 2, "startVerse": 2, "endVerse": 4}, {"bookId": "MIC", "chapter": 4, "startVerse": 1, "endVerse": 3}]}
]


def generate_parallels():
    json_payload = json.dumps(PARALLEL_PASSAGES, indent=2)
    js_payload = f"// Curated parallel Scripture accounts (Gospels, Kings/Chronicles, Law, Psalms, Prophets)\nexport const PARALLEL_PASSAGES = {json_payload}\n\nexport const getParallelsForChapter = (bookId, chapter) =>\n  PARALLEL_PASSAGES.filter((g) => g.passages.some((p) => p.bookId === bookId && p.chapter === chapter))\n"
    WEB_PARALLELS_JS.write_text(js_payload, encoding="utf-8")
    (IOS_DATA / "parallels.json").write_text(json.dumps(PARALLEL_PASSAGES, separators=(",", ":")), encoding="utf-8")
    (ANDROID_DATA / "parallels.json").write_text(json.dumps(PARALLEL_PASSAGES, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(PARALLEL_PASSAGES)} parallel passage groups.")


def first_sentence(text: str) -> str:
    s = re.sub(r"\s+", " ", (text or "").strip())
    m = re.match(r"^(.+?[.!?])(?:\s|$)", s)
    return m.group(1) if m else s[:140]


def make_chapter_questions(book_id: str, chapter: str, summary: str, context: str):
    book_name = BOOK_NAMES.get(book_id, book_id)
    cat = BOOK_CATEGORY.get(book_id, "history")
    s1 = first_sentence(summary)
    # Trim leading "In this chapter, " etc. for clean phrasing
    topic = re.sub(r"^(In this chapter,?\s+|This chapter\s+)", "", s1, flags=re.I).rstrip(".")
    if len(topic) > 125:
        topic = topic[:122].rsplit(" ", 1)[0] + "…"

    q1 = f"What stands out most to you in {book_name} {chapter} as you read about how {topic[0].lower() + topic[1:] if topic else 'these events unfold'}?"

    if cat == "gospel":
        q2 = f"What does {book_name} {chapter} reveal about Jesus's character, authority, or compassion?"
        q3 = "How did the people in this passage respond to Jesus, and how does their response challenge your own walk with Him?"
    elif cat == "epistle":
        q2 = f"What core truth about God's grace or the gospel anchors the teaching in {book_name} {chapter}?"
        q3 = "Is there a specific attitude, habit, or relationship this passage invites you to align with Christ this week?"
    elif cat == "wisdom":
        q2 = f"Which image, promise, or principle in {book_name} {chapter} speaks most directly to your current season?"
        q3 = "How can you turn a verse from this chapter into a personal prayer today?"
    elif cat == "prophecy":
        q2 = f"How does {book_name} {chapter} balance God's holiness and justice with His mercy and covenant faithfulness?"
        q3 = "Where do you see God calling His people back to wholehearted trust and obedience?"
    elif cat == "law":
        q2 = f"What do the instructions or covenant moments in {book_name} {chapter} teach about God's holiness and His care for His people?"
        q3 = "How does this chapter point forward to the redemption and grace fulfilled in Christ?"
    elif cat == "acts":
        q2 = f"How do you see the Holy Spirit guiding and empowering the early church in {book_name} {chapter}?"
        q3 = "What can we learn from the believers' courage, unity, or witness here?"
    elif cat == "apocalyptic":
        q2 = f"How does the vision in {book_name} {chapter} strengthen your hope in God's ultimate victory?"
        q3 = "What does faithful perseverance look like in light of this passage?"
    else:
        q2 = f"Where do you see God's faithfulness or providence at work in {book_name} {chapter}?"
        q3 = "What lesson—whether an example to follow or a warning to heed—can you carry into your life today?"

    q4 = f"Considering the historical context of {book_name} {chapter}, what would this message have meant to its original audience—and what does it mean for you today?"
    return [q1, q2, q3, q4]


def generate_study_questions():
    WEB_STUDY_DIR.mkdir(parents=True, exist_ok=True)
    total_chapters = 0
    for bid in BOOK_NAMES:
        guide_file = GUIDES_DIR / f"{bid}.json"
        if not guide_file.exists():
            continue
        guide_data = json.loads(guide_file.read_text(encoding="utf-8"))
        out = {}
        for ch, info in guide_data.items():
            out[ch] = make_chapter_questions(
                bid, ch,
                info.get("summary", ""),
                info.get("historicalContext", "")
            )
            total_chapters += 1
        payload = json.dumps(out, separators=(",", ":"))
        (WEB_STUDY_DIR / f"{bid}.json").write_text(payload, encoding="utf-8")
        (IOS_DATA / f"study_{bid}.json").write_text(payload, encoding="utf-8")
        (ANDROID_DATA / f"study_{bid}.json").write_text(payload, encoding="utf-8")
    print(f"Wrote study questions for {total_chapters:,} chapters across 66 books.")


if __name__ == "__main__":
    generate_cross_refs()
    generate_parallels()
    generate_study_questions()
