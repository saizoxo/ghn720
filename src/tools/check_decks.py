#!/usr/bin/env python3
"""Confirm the authored decks: TSV <-> JSON parity, coverage, duplicates and placeholder scan.

Run after editing src/tools/decks/*.tsv:  python3 src/tools/check_decks.py
Exit code 1 on any failure so CI/tests can gate on it.
"""
import collections, glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.dirname(HERE)
CHAPTERS = json.load(open(os.path.join(HERE, 'chapters_enriched.json'), encoding='utf-8'))
BY_ID = {c['id']: c for c in CHAPTERS}
BAD_BACK = re.compile(r'\?|\bTODO\b|\bTBD\b|placeholder|lorem ipsum', re.I)
BAD_ANY = re.compile(r'\bTODO\b|\bTBD\b|placeholder|lorem ipsum|\?\?', re.I)


def expected_from_tsv():
    by_subject, seen, errors, flags = {}, set(), [], []
    for fn in sorted(glob.glob(os.path.join(HERE, 'decks', '*.tsv'))):
        for ln, line in enumerate(open(fn, encoding='utf-8'), 1):
            line = line.rstrip('\n')
            if not line.strip():
                continue
            parts = line.split('\t')
            where = f'{os.path.basename(fn)}:{ln}'
            if len(parts) != 4:
                errors.append(f'{where}: expected 4 tab-separated fields, got {len(parts)}')
                continue
            cid, typ, front, back = parts
            if cid not in BY_ID:
                errors.append(f'{where}: unknown chapter id {cid}')
                continue
            if typ not in ('formula', 'fact'):
                errors.append(f'{where}: bad type {typ}')
                continue
            if front != front.strip() or back != back.strip():
                errors.append(f'{where}: leading/trailing whitespace')
            if len(front) < 8 or len(front) > 220:
                errors.append(f'{where}: front length {len(front)} out of range')
            if len(back) < 20 or len(back) > 700:
                errors.append(f'{where}: back length {len(back)} out of range')
            if BAD_ANY.search(front) or BAD_BACK.search(back):
                flags.append(f'{where}: placeholder/hedge token')
            c = BY_ID[cid]
            count = sum(1 for k in seen if k.startswith(cid + ':')) + 1
            seen.add(f'{cid}:{count}')
            by_subject.setdefault(c['subject'].lower(), []).append({
                'id': f'deck-{cid.lower()}-{count:02d}', 'subject': c['subject'], 'chapter': c['title'], 'type': typ,
                'front': front.strip(), 'back': back.strip(), 'tags': [typ, 'deck'],
            })
    return by_subject, errors, flags


def main():
    errors, flags = [], []
    by_subject, errors, flags = expected_from_tsv()
    all_cards = []
    for subj, cards in sorted(by_subject.items()):
        path = os.path.join(SRC, 'content', f'deck_{subj}.json')
        if not os.path.exists(path):
            errors.append(f'missing {path}; run gen_decks.py')
            continue
        saved = json.load(open(path, encoding='utf-8'))
        if saved != cards:
            errors.append(f'{os.path.basename(path)} is stale or differs from TSV; run gen_decks.py')
        all_cards += saved
    # duplicate fronts / backs across the whole pool
    for key in ('front', 'back'):
        cnt = collections.Counter(re.sub(r'\s+', ' ', c[key]).strip().lower() for c in all_cards)
        dup = [k for k, v in cnt.items() if v > 1]
        if dup:
            errors.append(f'duplicate {key}s: {dup[:3]}')
    ids = collections.Counter(c['id'] for c in all_cards)
    if any(v > 1 for v in ids.values()):
        errors.append('duplicate card ids')
    # chapter coverage
    per_ch = collections.Counter(c['id'] for c in all_cards)  # placeholder to keep structure obvious
    ch_by_title = {}
    for c in all_cards:
        ch_by_title.setdefault((c['subject'], c['chapter']), []).append(c)
    missing = [c['id'] + ' ' + c['title'] for c in CHAPTERS if not ch_by_title.get((c['subject'], c['title']))]
    if missing:
        errors.append(f'chapters with no deck card: {missing[:5]}')
    counts = sorted(len(ch_by_title.get((c['subject'], c['title']), [])) for c in CHAPTERS)
    median = counts[len(counts) // 2] if counts else 0

    print('DECK CONFIRMATION')
    for subj, cards in sorted(by_subject.items()):
        types = collections.Counter(c['type'] for c in cards)
        chs = sorted({c['chapter'] for c in cards})
        per = collections.Counter(c['chapter'] for c in cards)
        print(f'  {subj.title():9s} {len(cards):3d} cards · {len(chs):2d} chapters · formula {types["formula"]:3d} · fact {types["fact"]:3d} · per chapter {min(per.values())}–{max(per.values())}')
    print(f'  total     {len(all_cards)} cards · chapters with a deck {len(CHAPTERS) - len(missing)}/{len(CHAPTERS)} · min {counts[0]} · median {median} · max {counts[-1]}')
    # full pool check from built dist (curated + auto + decks)
    dist = os.path.join(os.path.dirname(SRC), 'dist', 'index.html')
    if os.path.exists(dist):
        m = re.search(r'window\.NCERT_FLASHCARDS = (\[.*?\]);\n', open(dist, encoding='utf-8').read(), re.S)
        if m:
            pool = json.loads(m.group(1))
            deck_ids = {c['id'] for c in all_cards}
            in_pool = sum(1 for c in pool if c['id'] in deck_ids)
            if in_pool != len(all_cards):
                errors.append(f'dist pool contains {in_pool}/{len(all_cards)} deck cards; rebuild')
            pool_types = collections.Counter(c.get('type', 'fact') for c in pool)
            pool_ch = collections.Counter((c.get('subject'), c.get('chapter')) for c in pool)
            thin = [c['id'] + ' ' + c['title'] for c in CHAPTERS if pool_ch.get((c['subject'], c['title']), 0) < 5]
            if thin:
                errors.append(f'chapters with fewer than 5 cards in the built pool: {thin[:5]}')
            print(f'  built app {len(pool)} cards in pool (curated + auto + {in_pool} deck) · types {dict(pool_types)} · min per chapter {min(pool_ch.get((c["subject"], c["title"]), 0) for c in CHAPTERS)}')
    if flags:
        print('  quality flags (review):', *flags, sep='\n   - ')
    if errors:
        print('DECK CHECK FAILED:', *errors, sep='\n - ')
        sys.exit(1)
    print('DECK CHECK PASSED')


if __name__ == '__main__':
    main()
