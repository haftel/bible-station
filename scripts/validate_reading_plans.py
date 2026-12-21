#!/usr/bin/env python3
"""
Validate chronological segments, test length-balanced partitioning across all 9 premade plans,
and generate shared Reading Plan data files for Web (JS), iOS (Swift), and Android (Kotlin).
"""
import json
from pathlib import Path
from statistics import mean, median

WEIGHTS_PATH = Path("/Users/jared/Dev/bible-station/scripts/chapter_weights.json")
with open(WEIGHTS_PATH, "r", encoding="utf-8") as f:
    WEIGHTS = json.load(f)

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
BOOK_MAX = dict(CANONICAL_BOOKS)

# Compact chronological segments: (bookId, startCh, endCh)
RAW_CHRONO = [
    # Creation & Patriarchs
    ("GEN", 1, 11), ("JOB", 1, 42), ("GEN", 12, 50),
    # Exodus & Wilderness
    ("EXO", 1, 40), ("LEV", 1, 27), ("NUM", 1, 36), ("PSA", 90, 90), ("DEU", 1, 34),
    # Conquest & Judges
    ("JOS", 1, 24), ("JDG", 1, 21), ("RUT", 1, 4),
    # United Kingdom
    ("1SA", 1, 20),
    ("PSA", 59, 59), ("PSA", 56, 56), ("PSA", 34, 34), ("PSA", 52, 52),
    ("PSA", 57, 57), ("PSA", 142, 142), ("PSA", 54, 54), ("PSA", 63, 63),
    ("1SA", 21, 31),
    ("2SA", 1, 12),
    ("PSA", 18, 18), ("PSA", 60, 60), ("PSA", 51, 51), ("PSA", 32, 32),
    ("PSA", 86, 86), ("PSA", 122, 122), ("PSA", 145, 145),
    ("2SA", 13, 24),
    ("PSA", 3, 4), ("PSA", 7, 7), ("PSA", 12, 13), ("PSA", 28, 30),
    ("PSA", 38, 41), ("PSA", 55, 55), ("PSA", 61, 62), ("PSA", 64, 64),
    ("PSA", 68, 71), ("PSA", 103, 103), ("PSA", 108, 110), ("PSA", 138, 141),
    ("PSA", 143, 144),
    ("1CH", 1, 29),
    # Remaining Psalms grouped naturally in Temple worship era
    ("1KI", 1, 11), ("2CH", 1, 9), ("PRO", 1, 31), ("SNG", 1, 8), ("ECC", 1, 12),
    # Divided Kingdom & Prophets
    ("1KI", 12, 22), ("2CH", 10, 20),
    ("OBA", 1, 1), ("JOL", 1, 3), ("JON", 1, 4), ("AMO", 1, 9), ("HOS", 1, 14),
    ("2KI", 1, 17), ("2CH", 21, 28),
    ("ISA", 1, 39), ("MIC", 1, 7),
    ("2KI", 18, 25), ("2CH", 29, 36),
    ("NAM", 1, 3), ("ZEP", 1, 3), ("HAB", 1, 3),
    ("JER", 1, 52), ("LAM", 1, 5),
    ("ISA", 40, 66),
    # Exile
    ("EZK", 1, 48), ("DAN", 1, 12),
    # Return & Restoration
    ("EZR", 1, 6), ("HAG", 1, 2), ("ZEC", 1, 14),
    ("EST", 1, 10),
    ("EZR", 7, 10), ("NEH", 1, 13), ("MAL", 1, 4),
    # Gospels (harmonized blocks)
    ("LUK", 1, 1), ("MAT", 1, 1), ("LUK", 2, 2), ("MAT", 2, 2),
    ("MRK", 1, 1), ("MAT", 3, 4), ("LUK", 3, 4), ("JHN", 1, 4),
    ("MRK", 2, 6), ("MAT", 5, 13), ("LUK", 5, 9), ("JHN", 5, 6),
    ("MAT", 14, 20), ("MRK", 7, 10), ("LUK", 10, 18), ("JHN", 7, 11),
    ("MAT", 21, 25), ("MRK", 11, 13), ("LUK", 19, 21), ("JHN", 12, 17),
    ("MAT", 26, 28), ("MRK", 14, 16), ("LUK", 22, 24), ("JHN", 18, 21),
    # Early Church & Epistles
    ("ACT", 1, 12), ("JAS", 1, 5),
    ("ACT", 13, 14), ("GAL", 1, 6),
    ("ACT", 15, 18), ("1TH", 1, 5), ("2TH", 1, 3),
    ("ACT", 19, 20), ("1CO", 1, 16), ("2CO", 1, 13), ("ROM", 1, 16),
    ("ACT", 21, 28),
    ("EPH", 1, 6), ("COL", 1, 4), ("PHM", 1, 1), ("PHP", 1, 4),
    ("1TI", 1, 6), ("TIT", 1, 3), ("1PE", 1, 5), ("2TI", 1, 4), ("2PE", 1, 3),
    ("HEB", 1, 13), ("JUD", 1, 1), ("1JN", 1, 5), ("2JN", 1, 1), ("3JN", 1, 1),
    ("REV", 1, 22),
]

# Insert all unassigned Psalms right after 1CH 1-29 in numeric ranges
assigned_psa = set()
for b, s, e in RAW_CHRONO:
    if b == "PSA":
        assigned_psa.update(range(s, e + 1))

missing_psa = sorted(set(range(1, 151)) - assigned_psa)
missing_psa_ranges = []
for ch in missing_psa:
    if missing_psa_ranges and missing_psa_ranges[-1][2] + 1 == ch:
        missing_psa_ranges[-1] = ("PSA", missing_psa_ranges[-1][1], ch)
    else:
        missing_psa_ranges.append(("PSA", ch, ch))

CHRONO_SEGMENTS = []
for seg in RAW_CHRONO:
    CHRONO_SEGMENTS.append(seg)
    if seg == ("1CH", 1, 29):
        CHRONO_SEGMENTS.extend(missing_psa_ranges)

def expand_segments(segs):
    out = []
    for b, s, e in segs:
        for ch in range(s, e + 1):
            out.append((b, ch))
    return out

def validate_list(name, items):
    expected = [(b, ch) for b, cnt in CANONICAL_BOOKS for ch in range(1, cnt + 1)]
    seen = set()
    dups = []
    for it in items:
        if it in seen:
            dups.append(it)
        seen.add(it)
    missing = set(expected) - seen
    extra = seen - set(expected)
    assert not dups and not missing and not extra, f"{name} invalid! dups={dups}, missing={missing}, extra={extra}"
    print(f"OK {name}: {len(items)} chapters, 0 dups, 0 missing")

def weight_of(item):
    b, ch = item
    return WEIGHTS[b][ch - 1]

def balance_partition(items, num_days):
    n = len(items)
    if n == 0 or num_days <= 0:
        return []
    days = min(num_days, n)
    weights = [weight_of(x) for x in items]
    total_w = sum(weights)

    result = []
    idx = 0
    rem_w = total_w
    for d in range(days):
        rem_days = days - d
        if rem_days == 1:
            result.append(items[idx:])
            break
        target = rem_w / rem_days
        day_items = []
        day_w = 0
        while idx < n:
            max_take_end = n - (rem_days - 1)
            if idx >= max_take_end:
                break
            w = weights[idx]
            if not day_items:
                day_items.append(items[idx])
                day_w += w
                idx += 1
            else:
                if abs((day_w + w) - target) <= abs(day_w - target):
                    day_items.append(items[idx])
                    day_w += w
                    idx += 1
                else:
                    break
        result.append(day_items)
        rem_w -= day_w
    return result

def distribute_evenly(items, num_days):
    """Distribute items (len <= num_days) evenly across num_days with no repeats."""
    result = [[] for _ in range(num_days)]
    m = len(items)
    if m == 0:
        return result
    if m >= num_days:
        return balance_partition(items, num_days)
    # Spread m items evenly across num_days using Bresenham-style spacing
    for i, item in enumerate(items):
        day_idx = int((i + 0.5) * num_days / m)
        day_idx = min(day_idx, num_days - 1)
        result[day_idx].append(item)
    return result

def generate_traditional(num_days):
    ot_items = [(b, ch) for b, cnt in CANONICAL_BOOKS[:39] if b not in ("PSA", "PRO") for ch in range(1, cnt + 1)]
    nt_items = [(b, ch) for b, cnt in CANONICAL_BOOKS[39:] for ch in range(1, cnt + 1)]
    wisdom_items = [(b, ch) for b in ("PSA", "PRO") for ch in range(1, BOOK_MAX[b] + 1)]

    ot_days = distribute_evenly(ot_items, num_days)
    nt_days = distribute_evenly(nt_items, num_days)
    wisdom_days = distribute_evenly(wisdom_items, num_days)
    return [ot_days[i] + nt_days[i] + wisdom_days[i] for i in range(num_days)]

def print_stats(label, day_lists):
    flat = [x for d in day_lists for x in d]
    validate_list(label, flat)
    ws = [sum(weight_of(x) for x in d) for d in day_lists]
    cs = [len(d) for d in day_lists]
    print(f"  {label}: days={len(day_lists)}, ch/day={min(cs)}..{max(cs)} (avg {mean(cs):.1f}), words/day={min(ws)}..{max(ws)} (med {int(median(ws))}, avg {int(mean(ws))})")

canonical = [(b, ch) for b, cnt in CANONICAL_BOOKS for ch in range(1, cnt + 1)]
chrono = expand_segments(CHRONO_SEGMENTS)
validate_list("canonical", canonical)
validate_list("chrono", chrono)

for days, name in [(365, "Year"), (180, "6 Months"), (60, "2 Months")]:
    print_stats(f"{name} Canonical", balance_partition(canonical, days))
    print_stats(f"{name} Chronological", balance_partition(chrono, days))
    print_stats(f"{name} Traditional", generate_traditional(days))

print(f"\nCHRONO_SEGMENTS count: {len(CHRONO_SEGMENTS)}")
print("Sample CHRONO_SEGMENTS:", CHRONO_SEGMENTS[:8])
