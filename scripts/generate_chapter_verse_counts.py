#!/usr/bin/env python3
"""
Generates exact verse counts for all 1,189 Bible chapters from public/data/translations/niv2011/*.json
and writes them to Web (src/data/chapterVerseCounts.js), iOS (Resources/BibleData/chapter_verse_counts.json),
and Android (assets/bible_data/chapter_verse_counts.json), plus a compact JSON for reference.
"""
import json
from pathlib import Path

WEB_ROOT = Path("/Users/jared/Dev/bible-station")
NIV_DIR = WEB_ROOT / "public/data/translations/niv2011"
IOS_DATA = Path("/Users/jared/Documents/Bible Station/Bible Station/Resources/BibleData")
ANDROID_DATA = Path("/Users/jared/Documents/Bible Station Android/app/src/main/assets/bible_data")

counts = {}
total_chapters = 0
total_verses = 0

for f in sorted(NIV_DIR.glob("*.json")):
    book_id = f.stem
    data = json.loads(f.read_text(encoding="utf-8"))
    ch_nums = sorted((int(k) for k in data.keys() if k.isdigit()))
    arr = []
    for ch in ch_nums:
        v_map = data[str(ch)]
        v_count = len([k for k in v_map.keys() if k.isdigit()])
        arr.append(v_count)
        total_chapters += 1
        total_verses += v_count
    counts[book_id] = arr

# 1. Web JS module
js_out = (
    "// Exact verse counts per chapter (1-indexed via array[chapter - 1]) for all 66 books / 1,189 chapters\n"
    f"export const CHAPTER_VERSE_COUNTS = {json.dumps(counts, separators=(',', ':'))}\n\n"
    "export const getChapterVerseCount = (bookId, chapter) => {\n"
    "  const arr = CHAPTER_VERSE_COUNTS[bookId]\n"
    "  if (!arr || chapter < 1 || chapter > arr.length) return 0\n"
    "  return arr[chapter - 1] || 0\n"
    "}\n"
)
(WEB_ROOT / "src/data/chapterVerseCounts.js").write_text(js_out, encoding="utf-8")

# 2. Native JSON files + Swift/Kotlin static maps
json_payload = json.dumps(counts, separators=(",", ":"))
(IOS_DATA / "chapter_verse_counts.json").write_text(json_payload, encoding="utf-8")
(ANDROID_DATA / "chapter_verse_counts.json").write_text(json_payload, encoding="utf-8")

# Verify spot checks
assert counts["1JN"][0] == 10, f"Expected 1 John 1 = 10 verses, got {counts['1JN'][0]}"
assert counts["PSA"][22] == 6, f"Expected Psalm 23 = 6 verses, got {counts['PSA'][22]}"
assert total_chapters == 1189, f"Expected 1189 chapters, got {total_chapters}"
print(f"Generated chapter verse counts: {len(counts)} books, {total_chapters} chapters, {total_verses:,} verses.")
print(f"Spot check: 1 John 1 = {counts['1JN'][0]} verses, Psalm 23 = {counts['PSA'][22]} verses, Psalm 119 = {counts['PSA'][118]} verses.")
