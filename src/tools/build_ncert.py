#!/usr/bin/env python3
"""Build the offline NCERT library (rendered pages + text layer + search index)
from the official NCERT chapter PDFs downloaded from ncert.nic.in.

Usage: python3 build_ncert.py [extracted_pdf_dir] [output_library_dir]
"""
import os, sys, io, re, json, glob, time, shutil
from multiprocessing import Pool
from PIL import Image
import pypdfium2 as pdfium

SRC_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_EXT = '/data/user/0/ai.antigem/files/home/projects/neet-ug-2027/research/ncert_dl/ext'
DEFAULT_OUT = os.path.join(SRC_DIR, 'library')
SCALE = 1.2
QUALITY = 62
WORKERS = 6

BOOKS = [
    ('keph1', 'Physics', '11', 'Physics Part I', 'Class XI · Units & Measurement to Gravitation', [
        'Units and Measurement', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion',
        'Work, Energy and Power', 'System of Particles and Rotational Motion', 'Gravitation']),
    ('keph2', 'Physics', '11', 'Physics Part II', 'Class XI · Solids, Fluids, Heat, Waves', [
        'Mechanical Properties of Solids', 'Mechanical Properties of Fluids', 'Thermal Properties of Matter',
        'Thermodynamics', 'Kinetic Theory', 'Oscillations', 'Waves']),
    ('leph1', 'Physics', '12', 'Physics Part I', 'Class XII · Electrostatics to EM Waves', [
        'Electric Charges and Fields', 'Electrostatic Potential and Capacitance', 'Current Electricity',
        'Moving Charges and Magnetism', 'Magnetism and Matter', 'Electromagnetic Induction',
        'Alternating Current', 'Electromagnetic Waves']),
    ('leph2', 'Physics', '12', 'Physics Part II', 'Class XII · Optics, Modern Physics, Electronics', [
        'Ray Optics and Optical Instruments', 'Wave Optics', 'Dual Nature of Radiation and Matter',
        'Atoms', 'Nuclei', 'Semiconductor Electronics']),
    ('kech1', 'Chemistry', '11', 'Chemistry Part I', 'Class XI · Physical & Inorganic Chemistry', [
        'Some Basic Concepts of Chemistry', 'Structure of Atom',
        'Classification of Elements and Periodicity in Properties', 'Chemical Bonding and Molecular Structure',
        'Thermodynamics', 'Equilibrium']),
    ('kech2', 'Chemistry', '11', 'Chemistry Part II', 'Class XI · Redox & Organic Chemistry', [
        'Redox Reactions', 'Organic Chemistry: Some Basic Principles and Techniques', 'Hydrocarbons']),
    ('lech1', 'Chemistry', '12', 'Chemistry Part I', 'Class XII · Physical & Inorganic Chemistry', [
        'Solutions', 'Electrochemistry', 'Chemical Kinetics', 'The d- and f-Block Elements',
        'Coordination Compounds']),
    ('lech2', 'Chemistry', '12', 'Chemistry Part II', 'Class XII · Organic Chemistry', [
        'Haloalkanes and Haloarenes', 'Alcohols, Phenols and Ethers',
        'Aldehydes, Ketones and Carboxylic Acids', 'Amines', 'Biomolecules']),
    ('kebo1', 'Biology', '11', 'Biology', 'Class XI · Living World to Chemical Coordination', [
        'The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom',
        'Morphology of Flowering Plants', 'Anatomy of Flowering Plants', 'Structural Organisation in Animals',
        'Cell: The Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division',
        'Photosynthesis in Higher Plants', 'Respiration in Plants', 'Plant Growth and Development',
        'Breathing and Exchange of Gases', 'Body Fluids and Circulation',
        'Excretory Products and their Elimination', 'Locomotion and Movement',
        'Neural Control and Coordination', 'Chemical Coordination and Integration']),
    ('lebo1', 'Biology', '12', 'Biology', 'Class XII · Reproduction to Biodiversity', [
        'Sexual Reproduction in Flowering Plants', 'Human Reproduction', 'Reproductive Health',
        'Principles of Inheritance and Variation', 'Molecular Basis of Inheritance', 'Evolution',
        'Human Health and Disease', 'Microbes in Human Welfare', 'Biotechnology: Principles and Processes',
        'Biotechnology and its Applications', 'Organisms and Populations', 'Ecosystem',
        'Biodiversity and Conservation']),
]

# NEET chapter id -> NCERT chapter keys (from data.js chapter list)
NMAP = {
    'PHY01': ['leph1-ch02'], 'PHY02': ['leph1-ch03'], 'PHY03': ['keph1-ch01'], 'PHY04': ['leph2-ch06'],
    'PHY05': ['keph1-ch06'], 'PHY06': ['leph2-ch03'], 'PHY07': ['leph1-ch04'], 'PHY08': ['leph2-ch01'],
    'PHY09': ['leph2-ch04'], 'PHY10': ['keph1-ch07'], 'PHY11': ['keph2-ch06'], 'PHY12': ['leph1-ch06'],
    'PHY13': ['leph1-ch08'], 'PHY14': ['keph1-ch05'], 'PHY15': ['keph2-ch02'], 'PHY16': ['leph1-ch07'],
    'PHY17': ['keph1-ch04'], 'PHY18': ['keph2-ch04'], 'PHY19': ['keph1-ch02'], 'PHY20': ['leph2-ch02'],
    'PHY21': ['keph2-ch05'], 'PHY22': ['leph1-ch01'], 'PHY23': ['leph1-ch05'], 'PHY24': ['leph2-ch05'],
    'PHY25': ['keph2-ch03'], 'PHY26': ['keph2-ch07'], 'PHY27': ['keph1-ch03'], 'PHY28': ['keph2-ch01'],
    'CHE01': ['lech1-ch05'], 'CHE02': ['lech2-ch03'], 'CHE03': ['kech2-ch02'], 'CHE04': ['kech1-ch04'],
    'CHE05': ['lech1-ch04'], 'CHE06': ['kech1-ch05'], 'CHE07': ['kech2-ch03'], 'CHE08': ['lech2-ch04'],
    'CHE09': ['kech1-ch01'], 'CHE10': ['kech1-ch06'], 'CHE11': ['lech1-ch03'], 'CHE12': ['lech1-ch01'],
    'CHE13': [], 'CHE14': ['lech2-ch05'], 'CHE15': ['kech1-ch03'], 'CHE16': ['lech1-ch02'],
    'CHE17': ['kech1-ch02'], 'CHE18': ['lech2-ch01'], 'CHE19': ['kech2-ch01'], 'CHE20': [],
    'CHE21': ['lech2-ch02'],
    'BIO01': ['lebo1-ch05'], 'BIO02': ['lebo1-ch09'], 'BIO03': ['kebo1-ch08'], 'BIO04': ['lebo1-ch02'],
    'BIO05': ['lebo1-ch07'], 'BIO06': ['lebo1-ch04'], 'BIO07': ['kebo1-ch09'], 'BIO08': ['lebo1-ch01'],
    'BIO09': ['kebo1-ch04'], 'BIO10': ['kebo1-ch05'], 'BIO11': ['kebo1-ch07'], 'BIO12': ['kebo1-ch11'],
    'BIO13': ['lebo1-ch06'], 'BIO14': ['lebo1-ch11'], 'BIO15': ['kebo1-ch10'], 'BIO16': ['kebo1-ch03'],
    'BIO17': ['kebo1-ch19'], 'BIO18': ['kebo1-ch13'], 'BIO19': ['lebo1-ch13'], 'BIO20': ['lebo1-ch12'],
    'BIO21': ['kebo1-ch02'], 'BIO22': ['lebo1-ch10'], 'BIO23': ['kebo1-ch17'], 'BIO24': ['kebo1-ch15'],
    'BIO25': ['lebo1-ch03'], 'BIO26': ['lebo1-ch08'], 'BIO27': ['kebo1-ch06'], 'BIO28': ['kebo1-ch12'],
    'BIO29': ['kebo1-ch16'], 'BIO30': ['kebo1-ch14'], 'BIO31': ['kebo1-ch18'], 'BIO32': ['kebo1-ch01'],
}

COMMON = set(('the of and to in a is that for it as was with be by on not he i this are or his from at which but have an they you were her she there would their we him been has when who will more no if out so said what up its about into than them can only other new some could time these two may then do first any my now such like our over man me even most made after also did many before must through back years where much your way well down should because each just those people mr how too little state good very make world still own see men work long get here between both life being under never day same another know while last might us great old year off come since against go came right used take three states himself few house use during without again place american around however home small found thought went say part once general high upon school every don dont does done ').split())

def quality_ok(text, chars):
    if chars < 40:
        return True
    pua = sum(1 for c in text if '\ue000' <= c <= '\uf8ff' or c == '\ufffd')
    if pua > chars * 0.04:
        return False
    words = re.findall(r"[A-Za-z][A-Za-z'\-]{2,}", text)
    if len(words) < 25:
        return True
    hits = sum(1 for w in words if w.lower() in COMMON)
    return hits / len(words) >= 0.22

def find_pdf(ext_dir, code, fn):
    hits = glob.glob(os.path.join(ext_dir, code, '**', fn), recursive=True)
    return hits[0] if hits else None

def extract_lines(page, scale, W, H):
    tp = page.get_textpage()
    text = tp.get_text_range()
    n = len(text)
    pw, ph = page.get_size()
    lines = []
    cur = []
    def flush():
        if not cur:
            return
        s = ''.join(c for c, _ in cur).strip()
        if not s:
            cur.clear(); return
        x0 = min(b[0] for _, b in cur); x1 = max(b[2] for _, b in cur)
        y0 = min(b[1] for _, b in cur); y1 = max(b[3] for _, b in cur)
        if x1 - x0 > 1 and y1 - y0 > 0.5:
            lx = x0 * scale; ly = (ph - y1) * scale
            lw = (x1 - x0) * scale; lh = (y1 - y0) * scale
            lines.append([int(round(lx)), int(round(ly)), int(round(lw)), int(round(lh)), s])
        cur.clear()
    for i in range(n):
        ch = text[i]
        if ch in '\r\n':
            flush(); continue
        try:
            b = tp.get_charbox(i, loose=True)
        except Exception:
            b = None
        if not b or b[2] < b[0] or len(b) < 4:
            continue
        if '\ue000' <= ch <= '\uf8ff' or ch == '\ufffd':
            ch = '�'
        cur.append((ch, b))
    flush()
    tp.close()
    return lines, text

def process_book(args):
    code, ext_dir, out_dir = args
    t0 = time.time()
    meta = next(b for b in BOOKS if b[0] == code)
    _, subject, cls, label, blurb, titles = meta
    img_dir = os.path.join(out_dir, 'img', code)
    data_dir = os.path.join(out_dir, 'data', code)
    os.makedirs(img_dir, exist_ok=True); os.makedirs(data_dir, exist_ok=True)
    chapters = []
    search = {}
    stats = {'bytes': 0, 'pages': 0, 'bad_pages': 0}
    items = [(f'{code}ch{i+1:02d}', 'ch', i + 1, fn, title) for i, (fn, title) in enumerate([(f'{code}{i+1:02d}.pdf', t) for i, t in enumerate(titles)])]
    # files are not always <code><nn>.pdf for lebo/kebo? lebo101.. yes; kech2 201..; all follow code + 2 digits
    an = find_pdf(ext_dir, code, f'{code}an.pdf')
    if an:
        items.append((f'{code}-answers', 'answers', 0, f'{code}an.pdf', 'Answers'))
    for key, kind, num, fn, title in items:
        pdf_path = find_pdf(ext_dir, code, fn)
        if not pdf_path:
            print('MISSING', code, fn, flush=True); continue
        pdf = pdfium.PdfDocument(pdf_path)
        pages_meta = []; page_texts = []
        total = len(pdf)
        for pi in range(total):
            page = pdf[pi]
            pw, ph = page.get_size()
            img = page.render(scale=SCALE).to_pil().convert('RGB')
            W, H = img.size
            fn_img = f'{key}-{pi+1:02d}.webp'
            buf = io.BytesIO()
            img.save(buf, 'WEBP', quality=QUALITY, method=4)
            b = buf.getvalue()
            with open(os.path.join(img_dir, fn_img), 'wb') as f:
                f.write(b)
            stats['bytes'] += len(b)
            lines, raw = extract_lines(page, scale=W / pw, W=W, H=H)
            page_chars = sum(len(l[4]) for l in lines)
            ok = quality_ok(raw, len(raw))
            if not ok:
                stats['bad_pages'] += 1
            pages_meta.append({'w': W, 'h': H, 'img': f'img/{code}/{fn_img}', 'lines': lines if ok else [], 'ok': bool(ok)})
            txt = re.sub(r'\s+', ' ', ' '.join(l[4] for l in lines)).strip() if ok else ''
            if len(txt) > 20:
                page_texts.append([pi + 1, txt[:6000]])
            stats['pages'] += 1
        pdf.close()
        js = f"(window.NCERT_LIB.chapters=window.NCERT_LIB.chapters||{{}})['{key}']=" + json.dumps({'key': key, 'book': code, 'kind': kind, 'num': num, 'title': title, 'pages': pages_meta}, ensure_ascii=False, separators=(',', ':')) + ';\n'
        with open(os.path.join(data_dir, f'{key}.js'), 'w', encoding='utf-8') as f:
            f.write(js)
        search[key] = page_texts
        chapters.append({'key': key, 'kind': kind, 'num': num, 'title': title, 'pages': total, 'data': f'data/{code}/{key}.js', 'dir': f'img/{code}', 'badPages': sum(1 for p in pages_meta if not p['ok'])})
        print(f'  built {key} {title}: {total} pages ({time.time()-t0:.0f}s)', flush=True)
    return {
        'book': {'id': code, 'code': code, 'subject': subject, 'cls': cls, 'label': label, 'blurb': blurb, 'chapters': chapters},
        'search': search, 'stats': stats, 'seconds': round(time.time() - t0, 1)
    }

def main():
    ext_dir = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('NCERT_EXT', DEFAULT_EXT)
    out_dir = sys.argv[2] if len(sys.argv) > 2 else os.environ.get('NCERT_OUT', DEFAULT_OUT)
    only = sys.argv[3:] or None
    for sub in ['img', 'data']:
        p = os.path.join(out_dir, sub)
        if os.path.isdir(p): shutil.rmtree(p)
    os.makedirs(out_dir, exist_ok=True)
    jobs = [(b[0], ext_dir, out_dir) for b in BOOKS if not only or b[0] in only]
    t0 = time.time()
    with Pool(WORKERS) as pool:
        results = pool.map(process_book, jobs, chunksize=1)
    books = [r['book'] for r in results]
    search_all = {}
    for r in results:
        search_all.update(r['search'])
        print(f"== {r['book']['id']}: {r['stats']['pages']} pages, {r['stats']['bytes']/1048576:.1f} MB webp, bad pages {r['stats']['bad_pages']}, {r['seconds']}s", flush=True)
    manifest = {'meta': {'built': time.strftime('%Y-%m-%d'), 'scale': SCALE, 'quality': QUALITY,
                         'source': 'NCERT textbooks (Reprint 2026-27) from ncert.nic.in/textbook.php', 'pages': sum(b['pages'] for r in results for b in r['book']['chapters'])},
                'books': books, 'map': NMAP, 'chapters': {}}
    for b in books:
        for c in b['chapters']:
            manifest['chapters'][c['key']] = {'book': b['id'], 'subject': b['subject'], 'cls': b['cls'], 'bookLabel': b['label'], 'title': c['title'], 'kind': c['kind'], 'num': c['num'], 'pages': c['pages'], 'data': c['data'], 'dir': c['dir']}
    with open(os.path.join(out_dir, 'manifest.js'), 'w', encoding='utf-8') as f:
        f.write('window.NCERT_LIB = window.NCERT_LIB || {};\nwindow.NCERT_LIB.chapters = {};\n')
        f.write('window.NCERT_LIB.manifest = ' + json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + ';\n')
    s = json.dumps(search_all, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(out_dir, 'search.js'), 'w', encoding='utf-8') as f:
        f.write('(window.NCERT_LIB = window.NCERT_LIB || {}).search = ' + s + ';\n')
    print(f'DONE {len(books)} books, {manifest["meta"]["pages"]} pages, search {len(s)/1048576:.2f} MB, total {time.time()-t0:.0f}s', flush=True)
    print('TOTAL_WEBP_MB', round(sum(r['stats']['bytes'] for r in results) / 1048576, 1), flush=True)

if __name__ == '__main__':
    main()
