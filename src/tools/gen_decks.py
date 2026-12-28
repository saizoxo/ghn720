#!/usr/bin/env python3
"""Turn the compact TSV decks (src/tools/decks/*.tsv) into src/content/deck_*.json."""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.dirname(HERE)
CHAPTERS = {c['id']: c for c in json.load(open(os.path.join(HERE, 'chapters_enriched.json'), encoding='utf-8'))}
OUT = os.path.join(SRC, 'content')

def main():
    by_subject = {}
    seen = set()
    for fn in sorted(os.listdir(os.path.join(HERE, 'decks'))):
        if not fn.endswith('.tsv'):
            continue
        for ln, line in enumerate(open(os.path.join(HERE, 'decks', fn), encoding='utf-8'), 1):
            line = line.rstrip('\n')
            if not line.strip():
                continue
            parts = line.split('\t')
            if len(parts) != 4:
                sys.exit(f'{fn}:{ln}: expected 4 tab-separated fields, got {len(parts)}')
            cid, typ, front, back = parts
            if cid not in CHAPTERS:
                sys.exit(f'{fn}:{ln}: unknown chapter id {cid}')
            if typ not in ('formula', 'fact'):
                sys.exit(f'{fn}:{ln}: bad type {typ}')
            c = CHAPTERS[cid]
            count = sum(1 for k in seen if k.startswith(cid + ':')) + 1
            seen.add(f'{cid}:{count}')
            card = {
                'id': f'deck-{cid.lower()}-{count:02d}',
                'subject': c['subject'], 'chapter': c['title'], 'type': typ,
                'front': front.strip(), 'back': back.strip(),
                'tags': [typ, 'deck'],
            }
            by_subject.setdefault(c['subject'].lower(), []).append(card)
    for subj, cards in by_subject.items():
        out = os.path.join(OUT, f'deck_{subj}.json')
        json.dump(cards, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(f'{subj}: {len(cards)} cards -> {out}')
    print('total', sum(len(v) for v in by_subject.values()))

if __name__ == '__main__':
    main()
