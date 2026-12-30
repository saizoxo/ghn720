#!/usr/bin/env python3
"""Build the offline NEET 2027 app into dist/:
- index.html: inlined CSS, data, curated quiz + flashcard JSON and all JS
- library/: static NCERT reader assets (manifest.js, search.js, data/, img/)
Also writes .nojekyll so dist/ can be published directly with GitHub Pages.
"""
import os, sys, re, json, glob, shutil, hashlib

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SRC)
OUT_DIR = os.path.join(ROOT, 'dist')
OUT = os.path.join(OUT_DIR, 'index.html')

JS_ORDER = [
    'core.js', 'learn_content.js', 'learn_engine.js', 'approach_data.js', 'views_learn.js', 'views_course.js',
    'views_today_plan.js', 'views_syllabus.js', 'views_journal.js',
    'views_pyq.js', 'views_lab.js', 'views_practice.js', 'views_playbook.js', 'views_approach.js',
    'views_mocks.js', 'views_revision.js', 'views_library.js', 'views_bank.js', 'views_sources.js', 'boot.js',
]

def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()

def load_json_list(pattern):
    out = []
    for p in sorted(glob.glob(os.path.join(SRC, 'content', pattern))):
        with open(p, encoding='utf-8') as f:
            data = json.load(f)
        if not isinstance(data, list):
            raise SystemExit(f'{p}: expected a JSON array')
        out.extend(data)
    return out

def auto_cards():
    """Guarantee at least two cards for every chapter from the curated focus/trap fields."""
    path = os.path.join(SRC, 'tools', 'chapters_enriched.json')
    if not os.path.exists(path):
        return []
    chapters = json.load(open(path, encoding='utf-8'))
    cards = []
    for c in chapters:
        cid = c['id'].lower()
        if c.get('focus'):
            cards.append({'id': f'auto-{cid}-focus', 'subject': c['subject'], 'chapter': c['title'],
                          'type': 'fact', 'front': f"{c['title']} — what high-yield points must you revise?",
                          'back': c['focus'], 'tags': ['focus', 'revision']})
        if c.get('trap'):
            cards.append({'id': f'auto-{cid}-trap', 'subject': c['subject'], 'chapter': c['title'],
                          'type': 'trap', 'front': f"{c['title']} — what is the classic NEET trap here?",
                          'back': c['trap'], 'tags': ['trap']})
    return cards

def build_library_js():
    quiz = load_json_list('quiz_*.json')
    cards = load_json_list('cards_*.json') + load_json_list('deck_*.json') + auto_cards()
    # sanity checks so a bad content file never ships silently
    ids = set()
    for x in cards:
        assert x.get('id') and x['id'] not in ids, f'duplicate/bad card id {x.get("id")}'
        ids.add(x['id'])
        assert x.get('front') and x.get('back') and x.get('subject'), f'bad card {x}'
    qids = set()
    for x in quiz:
        assert x.get('id') and x['id'] not in qids, f'duplicate/bad quiz id {x.get("id")}'
        qids.add(x['id'])
        assert len(x.get('options', [])) == 4 and 0 <= x.get('answer', -1) < 4, f'bad quiz {x.get("id")}'
    payload = {'quiz': quiz, 'cards': cards}
    blob = ('window.NCERT_QUIZ = ' + json.dumps(quiz, ensure_ascii=False, separators=(',', ':')) + ';\n'
            'window.NCERT_FLASHCARDS = ' + json.dumps(cards, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'content: {len(quiz)} quiz questions, {len(cards)} flashcards')
    return blob, payload

def build_learn_js():
    """Curriculum units, authored chapter banks and curated lesson overrides.
    Validated strictly so malformed content fails the build instead of reaching a learner."""
    data_js = read(os.path.join(SRC, 'data.js'))
    chapter_ids = set(re.findall(r'"id"\s*:\s*"([A-Z]{3}\d{2})"', data_js)) or set(re.findall(r"id:\s*'([A-Z]{3}\d{2})'", data_js))
    if len(chapter_ids) < 50:
        raise SystemExit('build_learn_js: could not read chapter ids from data.js')
    curr = json.load(open(os.path.join(SRC, 'content', 'curriculum.json'), encoding='utf-8'))
    units = curr.get('units', [])
    seen = set()
    for u in units:
        if u.get('subject') not in ('Physics', 'Chemistry', 'Biology') or not u.get('title') or not u.get('chapters'):
            raise SystemExit(f'curriculum: bad unit {u.get("title")}')
        for cid in u['chapters']:
            if cid not in chapter_ids:
                raise SystemExit(f'curriculum: unknown chapter {cid}')
            if cid in seen:
                raise SystemExit(f'curriculum: duplicate chapter {cid}')
            seen.add(cid)
    missing = sorted(chapter_ids - seen)
    if missing:
        raise SystemExit('curriculum: chapters missing from units: ' + ', '.join(missing))

    bank = {}
    bank_dir = os.path.join(SRC, 'content', 'bank')
    n_ex = n_mcq = 0
    for path in sorted(glob.glob(os.path.join(bank_dir, '*.json'))):
        pack = json.load(open(path, encoding='utf-8'))
        for cid, ch in pack.items():
            if cid not in chapter_ids:
                raise SystemExit(f'{path}: unknown chapter {cid}')
            if cid in bank:
                raise SystemExit(f'{path}: chapter {cid} defined in two bank files')
            if not ch.get('approach') or not ch['approach'].get('first'):
                raise SystemExit(f'{path}: {cid} missing approach')
            for i, e in enumerate(ch.get('examples', [])):
                for k in ('q', 'plan', 'answer'):
                    if not str(e.get(k, '')).strip():
                        raise SystemExit(f'{path}: {cid} example {i + 1} missing {k}')
                if not e.get('explain') and not e.get('answer'):
                    raise SystemExit(f'{path}: {cid} example {i + 1} missing answer')
            for i, m in enumerate(ch.get('mcqs', [])):
                if len(m.get('options', [])) != 4 or not (0 <= m.get('answer', -1) < 4) or not str(m.get('q', '')).strip() or not str(m.get('explain', '')).strip():
                    raise SystemExit(f'{path}: {cid} mcq {i + 1} badly formed')
            bank[cid] = ch

    # Extra authored question packs (same shape, merged by chapter; approach stays from the base bank).
    plus_dir = os.path.join(SRC, 'content', 'bank_plus')
    for path in sorted(glob.glob(os.path.join(plus_dir, '*.json'))):
        pack = json.load(open(path, encoding='utf-8'))
        for cid, ch in pack.items():
            if cid not in bank:
                raise SystemExit(f'{path}: chapter {cid} has no base bank entry')
            base = bank[cid]
            for i, e in enumerate(ch.get('examples', [])):
                for k in ('q', 'plan', 'answer'):
                    if not str(e.get(k, '')).strip():
                        raise SystemExit(f'{path}: {cid} plus example {i + 1} missing {k}')
                base.setdefault('examples', []).append(e)
            for i, m in enumerate(ch.get('mcqs', [])):
                if len(m.get('options', [])) != 4 or not (0 <= m.get('answer', -1) < 4) or not str(m.get('q', '')).strip() or not str(m.get('explain', '')).strip():
                    raise SystemExit(f'{path}: {cid} plus mcq {i + 1} badly formed')
                base.setdefault('mcqs', []).append(m)
    for ch in bank.values():
        n_ex += len(ch.get('examples', [])); n_mcq += len(ch.get('mcqs', []))

    extra = json.load(open(os.path.join(SRC, 'content', 'extra.json'), encoding='utf-8'))
    types = {'mcq', 'application', 'assertion', 'fill', 'truefalse', 'numeric', 'match'}
    n_curated_lessons = 0
    for cid, ex in extra.items():
        if cid not in chapter_ids:
            raise SystemExit(f'extra.json: unknown chapter {cid}')
        for i, l in enumerate(ex.get('lessons', [])):
            n_curated_lessons += 1
            if not str(l.get('title', '')).strip() or not l.get('steps'):
                raise SystemExit(f'extra.json: {cid} lesson {i + 1} missing title/steps')
            for j, st in enumerate(l['steps']):
                if st.get('t') == 'explain':
                    if not st.get('body'):
                        raise SystemExit(f'extra.json: {cid} lesson {i + 1} explain step missing body')
                elif st.get('t') == 'ex':
                    x = st.get('ex') or {}
                    t = x.get('type') or 'mcq'
                    if t not in types:
                        raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} unknown type {t}')
                    if t in ('mcq', 'application'):
                        if len(x.get('options', [])) != 4 or not (0 <= x.get('answer', -1) < 4) or not x.get('explain'):
                            raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} bad {t}')
                    if t == 'assertion':
                        if not x.get('assertion') or not x.get('reason') or not x.get('explain'):
                            raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} missing assertion/reason')
                        if x.get('options') is not None and len(x['options']) != 4:
                            raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} assertion options must be 4')
                        if not (0 <= x.get('answer', -1) < 4):
                            raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} bad assertion answer')
                    if t == 'numeric':
                        if not x.get('q') or not is_number(x.get('answer')):
                            raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} bad numeric answer')
                    if t == 'fill' and (not x.get('sentence') or not '____' in x.get('sentence', '') or not x.get('accept')):
                        raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} bad fill')
                    if t == 'truefalse' and (not x.get('statement') or not isinstance(x.get('answer'), bool)):
                        raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} bad truefalse')
                    if t == 'match':
                        pairs = x.get('pairs') or []
                        if len(pairs) < 2 or any(not isinstance(p, list) or len(p) != 2 for p in pairs):
                            raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} bad match pairs')
                else:
                    raise SystemExit(f'extra.json: {cid} lesson {i + 1} step {j + 1} unknown step {st.get("t")}')
        for key, fields in (('numeric', ('q', 'answer', 'explain')), ('assertion', ('assertion', 'reason', 'explain'))):
            for i, x in enumerate(ex.get(key, [])):
                if any(x.get(f) in (None, '') for f in fields):
                    raise SystemExit(f'extra.json: {cid} {key} {i + 1} missing a field')
                if key == 'numeric' and not is_number(x.get('answer')):
                    raise SystemExit(f'extra.json: {cid} numeric {i + 1} answer not a number')
                if key == 'assertion' and not (0 <= x.get('answer', -1) < 4):
                    raise SystemExit(f'extra.json: {cid} assertion {i + 1} bad answer index')
    blob = ('window.SAKURA_CURRICULUM = ' + json.dumps(curr, ensure_ascii=False, separators=(',', ':')) + ';\n'
            'window.SAKURA_BANK = ' + json.dumps(bank, ensure_ascii=False, separators=(',', ':')) + ';\n'
            'window.SAKURA_EXTRA = ' + json.dumps(extra, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'learn content: {len(units)} units / {len(seen)} chapters, bank {len(bank)} chapters ({n_ex} examples, {n_mcq} MCQs), {n_curated_lessons} curated lessons')
    return blob, {'learnChapters': len(seen), 'learnUnits': len(units), 'bankChapters': len(bank), 'bankExamples': n_ex, 'bankMcqs': n_mcq, 'curatedLessons': n_curated_lessons}


def is_number(v):
    if isinstance(v, bool):
        return False
    try:
        float(v)
        return True
    except (TypeError, ValueError):
        return False


def escape_script(chunk):
    return re.sub(r'</script', r'<\/script', chunk, flags=re.I)

def main():
    tpl = read(os.path.join(SRC, 'template.html'))
    css = read(os.path.join(SRC, 'app.css'))
    data = read(os.path.join(SRC, 'data.js'))
    lib, payload = build_library_js()
    learn, learn_meta = build_learn_js()
    parts = []
    for name in JS_ORDER:
        p = os.path.join(SRC, 'js', name)
        if os.path.exists(p):
            parts.append(f'/* ===== {name} ===== */\n' + read(p))
        else:
            print('skip missing', name, file=sys.stderr)
    js = '\n'.join(parts)
    html = tpl.replace('/*__CSS__*/', css)
    html = html.replace('/*__LIBRARY__*/', escape_script(lib))
    html = html.replace('/*__LEARN__*/', escape_script(learn))
    html = html.replace('/*__DATA__*/', escape_script(data))
    html = html.replace('/*__JS__*/', escape_script(js))
    leftovers = re.findall(r'/\*__[A-Z]+__\*/', html)
    if leftovers:
        raise SystemExit('Unreplaced placeholders: ' + ', '.join(leftovers))
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)
    lib_src = os.path.join(SRC, 'library')
    lib_out = os.path.join(OUT_DIR, 'library')
    if os.path.isdir(lib_out):
        shutil.rmtree(lib_out)
    if os.path.isdir(lib_src):
        shutil.copytree(lib_src, lib_out, ignore=shutil.ignore_patterns('.*', '*.pyc'))
    else:
        print('WARNING: src/library missing; dist/index.html built without NCERT books', file=sys.stderr)
    build_id = hashlib.sha1(html.encode('utf-8')).hexdigest()[:10]
    web_src = os.path.join(SRC, 'web')
    if os.path.isdir(web_src):
        for name in os.listdir(web_src):
            src_path = os.path.join(web_src, name)
            if not os.path.isfile(src_path):
                continue
            if name == 'sw.js':
                sw = read(src_path).replace('__BUILD_ID__', build_id)
                with open(os.path.join(OUT_DIR, name), 'w', encoding='utf-8') as f:
                    f.write(sw)
            else:
                shutil.copy2(src_path, os.path.join(OUT_DIR, name))
    with open(os.path.join(OUT_DIR, 'build-meta.json'), 'w', encoding='utf-8') as f:
        json.dump(dict({'build': build_id, 'cards': len(payload['cards']), 'quiz': len(payload['quiz'])}, **learn_meta), f)
    open(os.path.join(OUT_DIR, '.nojekyll'), 'w').close()
    print(f'Built {OUT} ({len(html)/1024:.0f} KB) build {build_id}')
    print('External URLs in HTML (not loaded on boot):', len(re.findall(r'https?://', html)))

if __name__ == '__main__':
    main()
