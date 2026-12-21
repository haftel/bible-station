#!/usr/bin/env python3
"""
Generate exact word counts for all 1,189 Bible chapters from bundled NIV 2011 JSON files.
Outputs JSON mapping bookId -> [wordCountCh1, wordCountCh2, ...] for use by Web, iOS, and Android.
"""
import json
import os
import re
from pathlib import Path

BIBLE_DATA_DIR = Path("/Users/jared/Documents/Bible Station Android/app/src/main/assets/bible_data")
OUT_JSON = Path("/Users/jared/Dev/bible-station/scripts/chapter_weights.json")

CANONICAL_BOOKS = [
    ("GEN", 50), ("EXO", 40), ("LEV", 27), ("NUM", 36), ("DEU", 34),
    ("JOS", 24), ("JDG", 21), ("RUT", 4), ("1SA", 31), ("2SA", 24),
    ("1KI", 22), ("2KI", 25), ("1CH", 29), ("2CH", 36), ("EZR", 10),
    ("NEH", 13), ("EST", 10), ("JOB", 42), ("PSA", 150), ("PRO", 31),
    ("ECC", 12), ("SNG", 8), ("ISA", 66), ("JER", 52), ("LAM", 5),
    ("EZK", 48), ("DAN", 12), ("HOS", 14), ("JOL", 3), ("AMO", 9),
    ("OBA", 1), ("JON", 4), ("MIC", 7), ("NAM", 3), ("HAB", 3),
    ("ZEP", 3), ("HAG", 2), ("ZEC", 14), ("MAL", 4),
    ("MAT", 28), ("MRK", 16), ("LUK", 24), ("JHN", 21), ("ACT", 28),
    ("ROM", 16), ("1CO", 16), ("2CO", 13), ("GAL", 6), ("EPH", 6),
    ("PHP", 4), ("COL", 4), ("1TH", 5), ("2TH", 3), ("1TI", 6),
    ("2TI", 4), ("TIT", 3), ("PHM", 1), ("HEB", 13), ("JAS", 5),
    ("1PE", 5), ("2PE", 3), ("1JN", 5), ("2JN", 1), ("3JN", 1),
    ("JUD", 1), ("REV", 22),
]

def count_words(text: str) -> int:
    return len(re.findall(r"[A-Za-z0-9'\u2019-]+", text))

def main():
    weights = {}
    all_counts = []
    for book_id, expected_chapters in CANONICAL_BOOKS:
        path = BIBLE_DATA_DIR / f"niv2011_{book_id}.json"
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        book_weights = []
        for ch in range(1, expected_chapters + 1):
            ch_data = data.get(str(ch), {})
            words = sum(count_words(str(v)) for v in ch_data.values())
            book_weights.append(words)
            all_counts.append((words, f"{book_id}:{ch}"))
        weights[book_id] = book_weights

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(weights, f, separators=(",", ":"))

    total_ch = sum(len(v) for v in weights.values())
    total_words = sum(w for w, _ in all_counts)
    all_counts.sort()
    print(f"Total books: {len(weights)}, Total chapters: {total_ch}, Total words: {total_words:,}")
    print(f"Shortest: {all_counts[:3]}")
    print(f"Longest:  {all_counts[-3:]}")
    print(f"Median:   {all_counts[len(all_counts)//2]}")
    print(f"Wrote {OUT_JSON} ({OUT_JSON.stat().st_size:,} bytes)")

if __name__ == "__main__":
    main()
