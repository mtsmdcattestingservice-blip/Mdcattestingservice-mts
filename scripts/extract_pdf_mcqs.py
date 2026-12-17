import re
import json
import hashlib
import os
from datetime import datetime, timezone

pdf_path = 'public/assets/aistudio/MDCAT_Complete_MCQs_-_Ek_PDF__61_Chapters__9150_MCQs_103f15d3.pdf'
with open(pdf_path, 'rb') as f:
    data = f.read()

file_hash = hashlib.sha256(data).hexdigest()

obj_positions = {}
for m in re.finditer(rb'(\d+)\s+0\s+obj\b', data):
    obj_positions[int(m.group(1))] = m.end()

def get_obj_bytes(obj_id):
    start = obj_positions.get(obj_id)
    if start is None:
        return b''
    end = data.find(b'endobj', start)
    return data[start:end]

def get_stream(obj_id):
    b = get_obj_bytes(obj_id)
    s = b.find(b'stream')
    if s == -1:
        return b''
    s += 6
    if b[s:s+2] == b'\r\n':
        s += 2
    elif b[s:s+1] in (b'\n', b'\r'):
        s += 1
    e = b.rfind(b'endstream')
    return b[s:e]

cmap_cache = {}
def get_cmap(font_obj_id):
    if font_obj_id in cmap_cache:
        return cmap_cache[font_obj_id]
    b = get_obj_bytes(font_obj_id)
    m = re.search(rb'/ToUnicode\s+(\d+)\s+0\s+R', b)
    if not m:
        cmap_cache[font_obj_id] = {}
        return {}
    tu_id = int(m.group(1))
    st = get_stream(tu_id).decode('latin1', errors='ignore')
    mapping = {}
    for m2 in re.finditer(r'<([0-9a-fA-F]{4})>\s*<([0-9a-fA-F]+)>', st):
        src = int(m2.group(1), 16)
        dst_hex = m2.group(2)
        chars = ''.join(chr(int(dst_hex[i:i+4], 16)) for i in range(0, len(dst_hex), 4))
        mapping[src] = chars
    cmap_cache[font_obj_id] = mapping
    return mapping

def extract_pdf_literals(stream_bytes):
    out = []
    i = 0
    n = len(stream_bytes)
    while i < n:
        if stream_bytes[i] == 40:  # '('
            depth = 1
            i += 1
            buf = bytearray()
            while i < n and depth > 0:
                b = stream_bytes[i]
                if b == 92:  # backslash
                    i += 1
                    if i >= n:
                        break
                    esc = stream_bytes[i]
                    if esc == 110:
                        buf.append(10)
                    elif esc == 114:
                        buf.append(13)
                    elif esc == 116:
                        buf.append(9)
                    elif esc == 98:
                        buf.append(8)
                    elif esc == 102:
                        buf.append(12)
                    elif esc in (40, 41, 92):
                        buf.append(esc)
                    elif 48 <= esc <= 55:
                        oct_digits = chr(esc)
                        if i + 1 < n and 48 <= stream_bytes[i+1] <= 55:
                            i += 1
                            oct_digits += chr(stream_bytes[i])
                            if i + 1 < n and 48 <= stream_bytes[i+1] <= 55:
                                i += 1
                                oct_digits += chr(stream_bytes[i])
                        buf.append(int(oct_digits, 8) & 0xFF)
                    elif esc in (10, 13):
                        if esc == 13 and i + 1 < n and stream_bytes[i+1] == 10:
                            i += 1
                    else:
                        buf.append(esc)
                    i += 1
                elif b == 40:
                    depth += 1
                    buf.append(b)
                    i += 1
                elif b == 41:
                    depth -= 1
                    if depth > 0:
                        buf.append(b)
                    i += 1
                else:
                    buf.append(b)
                    i += 1
            out.append(bytes(buf))
        else:
            i += 1
    return out

def decode_page(page_obj_id):
    pb = get_obj_bytes(page_obj_id)
    cm = re.search(rb'/Contents\s*(?:\[\s*)?(\d+)\s+0\s+R', pb)
    if not cm:
        return ''
    content_id = int(cm.group(1))
    cb = get_obj_bytes(content_id)
    if b'stream' not in cb:
        sub_m = re.search(rb'(\d+)\s+0\s+R', cb)
        if sub_m:
            content_id = int(sub_m.group(1))
    res_blob = pb
    rm = re.search(rb'/Resources\s+(\d+)\s+0\s+R', pb)
    if rm:
        res_blob = pb + b'\n' + get_obj_bytes(int(rm.group(1)))
    fonts = {}
    for fm in re.finditer(rb'/(F[\d\-]+)\s+(\d+)\s+0\s+R', res_blob):
        fonts[fm.group(1).decode()] = get_cmap(int(fm.group(2)))
    st = get_stream(content_id)
    active_cmap = fonts.get('F1', {})
    lines = []
    for bt_m in re.finditer(rb'BT(.*?)ET', st, re.S):
        block = bt_m.group(1)
        tf_m = re.search(rb'/(F[\d\-]+)\s+[\d.]+\s+Tf', block)
        if tf_m:
            fname = tf_m.group(1).decode()
            if fname in fonts:
                active_cmap = fonts[fname]
        literals = extract_pdf_literals(block)
        if not literals:
            continue
        line_chars = []
        for raw in literals:
            for j in range(0, len(raw) - 1, 2):
                code = (raw[j] << 8) | raw[j+1]
                line_chars.append(active_cmap.get(code, ''))
        line = ''.join(line_chars).strip()
        if line:
            lines.append(line)
    return '\n'.join(lines)

p2 = get_obj_bytes(2)
kids_m = re.search(rb'/Kids\s*\[(.*?)\]', p2, re.S)
page_ids = [int(x) for x in re.findall(rb'(\d+)\s+0\s+R', kids_m.group(1))]

all_lines = []
for p_idx, pid in enumerate(page_ids):
    txt = decode_page(pid)
    for line in txt.split('\n'):
        all_lines.append((p_idx + 1, line))

ch_indices = [i for i, (p, l) in enumerate(all_lines) if '150 QUESTIONS' in l]

SUBJECT_MAP = {
    'logical reasoning': ('logical-reasoning', 'Logical Reasoning', 'LOGICAL-REASONING'),
    'english': ('english', 'English', 'ENGLISH'),
    'physics': ('physics', 'Physics', 'PHYSICS'),
    'chemistry': ('chemistry', 'Chemistry', 'CHEMISTRY'),
    'biology': ('biology', 'Biology', 'BIOLOGY'),
}

def slugify(text):
    return re.sub(r'[^A-Z0-9]+', '-', text.upper()).strip('-')

def classify_question(subject_id, q_text, explanation):
    t = (q_text + ' ' + explanation).lower()
    if subject_id == 'logical-reasoning':
        q_type = 'Logical Deduction'
    elif subject_id == 'english':
        if any(w in t for w in ['synonym', 'antonym', 'meaning', 'closest in meaning', 'vocabulary']):
            q_type = 'Synonym / Vocabulary'
        elif any(w in t for w in ['grammar', 'error', 'correct sentence', 'tense', 'preposition', 'punctuation', 'clause']):
            q_type = 'Grammar / Error Detection'
        else:
            q_type = 'Conceptual'
    elif any(w in q_text.lower() for w in ['calculate', 'find the', 'what is the value', 'how much', 'how many', 'm/s', 'joule', 'watt', 'volt', 'ampere', 'ohm', 'mole', 'gram', 'liter', 'ph ', 'wavelength', 'frequency', 'velocity', 'acceleration', 'force', 'mass', 'if a ', 'at what ']) and re.search(r'\d', q_text):
        q_type = 'Numerical'
    elif any(w in q_text.lower() for w in ['which of the following', 'identify', 'known as', 'discovered by', 'defined as', 'unit of', 'formula of', 'is called']):
        q_type = 'Fact-Based'
    elif any(w in q_text.lower() for w in ['predict', 'what happens when', 'if ', 'suppose', 'application', 'patient', 'experiment']):
        q_type = 'Application-Based'
    else:
        q_type = 'Conceptual'

    score = 0
    if q_type == 'Numerical':
        score += 1
    if len(q_text) > 135:
        score += 1
    if len(explanation) > 220:
        score += 1
    if any(w in t for w in ['except', 'not true', 'incorrect', 'simultaneously', 'ratio of', 'proportional']):
        score += 1
    if score >= 3:
        diff = 'Difficult'
    elif score >= 1:
        diff = 'Moderate'
    else:
        diff = 'Easy'
    return q_type, diff

q_start_re = re.compile(r'^(\d{1,3})\.\s+(.*)$')
opt_re = re.compile(r'^([A-D])\.\s+(.*)$')
ak_re = re.compile(r'^(\d{1,3})\.\s+([A-D])\b')
ex_re = re.compile(r'^(\d{1,3})\.\s+(?:([A-D])\s*[–—-]\s*|Correct answer:\s*([A-D])(?:\s*\([^)]*\))?[.:]?\s*)?(.*)$')

questions_list = []
chapters_summary = []
subject_chapter_counters = {}
conflict_records = []
seen_hashes = set()
duplicate_count = 0

for idx, ch_i in enumerate(ch_indices):
    end_i = ch_indices[idx+1] - 1 if idx + 1 < len(ch_indices) else len(all_lines)
    header_slice = [all_lines[k][1] for k in range(max(0, ch_i-4), ch_i)]
    start_page = all_lines[max(0, ch_i-2)][0]
    end_page = all_lines[min(len(all_lines)-1, end_i-1)][0]

    raw_header = ''
    for h in reversed(header_slice):
        if (' - ' in h or ' – ' in h or ' — ' in h) and not h.startswith('Complete 150') and not h.startswith('Questions 1') and '150 QUESTIONS' not in h:
            raw_header = h.replace(' – ', ' - ').replace(' — ', ' - ')
            break
    if not raw_header and header_slice:
        raw_header = header_slice[-1]

    if ' - ' in raw_header:
        subj_part, chap_part = raw_header.split(' - ', 1)
    else:
        subj_part, chap_part = 'Biology', raw_header

    subj_key = re.sub(r'^mdcat\s+', '', subj_part.strip().lower()).strip()
    subject_id, subject_name, subject_slug = SUBJECT_MAP.get(subj_key, ('biology', subj_part.strip(), slugify(subj_part)))
    chapter_title = chap_part.strip()
    chapter_slug = slugify(chapter_title)
    chapter_id = f'pdf-{subject_id}-{chapter_slug.lower()}'

    subject_chapter_counters[subject_id] = subject_chapter_counters.get(subject_id, 0) + 1
    subject_chapter_index = subject_chapter_counters[subject_id]

    mode = 'HEADER'
    qs = {}
    aks = {}
    exs = {}
    ex_stated_keys = {}
    cur_q = None
    cur_opt = None
    cur_ex = None

    for k in range(ch_i, end_i):
        p, line = all_lines[k]
        if line.startswith('Questions 1') and '150' in line:
            mode = 'QUESTIONS'
            continue
        elif line == 'ANSWER KEY':
            mode = 'ANSWER_KEY'
            continue
        elif line == 'DETAILED EXPLANATIONS':
            mode = 'EXPLANATIONS'
            continue
        elif line in ('150 QUESTIONS', 'Complete 150 MCQs with Answer Key & Detailed Explanations'):
            continue

        if mode == 'QUESTIONS':
            m_opt = opt_re.match(line)
            m_q = q_start_re.match(line)
            if m_opt and cur_q is not None:
                opt_letter = m_opt.group(1)
                qs[cur_q]['options'][opt_letter] = m_opt.group(2)
                cur_opt = opt_letter
            elif m_q:
                qnum = int(m_q.group(1))
                if 1 <= qnum <= 150 and (cur_q is None or qnum == cur_q + 1 or len(qs.get(cur_q, {}).get('options', {})) == 4):
                    cur_q = qnum
                    cur_opt = None
                    qs[cur_q] = {'q': m_q.group(2), 'options': {}, 'page': p}
                else:
                    if cur_opt:
                        qs[cur_q]['options'][cur_opt] += ' ' + line
                    elif cur_q:
                        qs[cur_q]['q'] += ' ' + line
            else:
                if cur_q is not None:
                    if cur_opt is not None:
                        qs[cur_q]['options'][cur_opt] += ' ' + line
                    else:
                        qs[cur_q]['q'] += ' ' + line
        elif mode == 'ANSWER_KEY':
            m_ak = ak_re.match(line)
            if m_ak:
                qnum = int(m_ak.group(1))
                aks[qnum] = m_ak.group(2)
        elif mode == 'EXPLANATIONS':
            m_ex = ex_re.match(line)
            if m_ex and 1 <= int(m_ex.group(1)) <= 150 and (cur_ex is None or int(m_ex.group(1)) == cur_ex + 1):
                cur_ex = int(m_ex.group(1))
                stated_k = m_ex.group(2) or m_ex.group(3) or None
                ex_body = m_ex.group(4).strip()
                exs[cur_ex] = ex_body
                if stated_k:
                    ex_stated_keys[cur_ex] = stated_k
            else:
                if cur_ex is not None:
                    exs[cur_ex] += ' ' + line

    chapter_conflicts = 0
    for qnum in range(1, 151):
        q_obj = qs[qnum]
        q_text = q_obj['q'].strip()
        opt_a = q_obj['options'].get('A', '').strip()
        opt_b = q_obj['options'].get('B', '').strip()
        opt_c = q_obj['options'].get('C', '').strip()
        opt_d = q_obj['options'].get('D', '').strip()
        ak_val = aks[qnum]
        ex_val = exs[qnum].strip()
        stated_key = ex_stated_keys.get(qnum)

        det_id = f'MDCAT-PDF-{subject_slug}-{chapter_slug}-{qnum}'
        norm_payload = f'{subject_id}|{chapter_title}|{qnum}|{q_text.lower()}|{opt_a.lower()}|{opt_b.lower()}|{opt_c.lower()}|{opt_d.lower()}'
        c_hash = hashlib.sha256(norm_payload.encode('utf-8')).hexdigest()[:24]
        if c_hash in seen_hashes:
            duplicate_count += 1
        seen_hashes.add(c_hash)

        val_status = 'PASS'
        if stated_key and stated_key != ak_val:
            val_status = 'SOURCE_CONFLICT'
            chapter_conflicts += 1
            conflict_records.append({
                'questionId': det_id,
                'subjectName': subject_name,
                'chapterTitle': chapter_title,
                'questionNumber': qnum,
                'answerKeyOption': ak_val,
                'explanationStatedOption': stated_key,
                'pdfPage': q_obj['page']
            })

        q_type, diff = classify_question(subject_id, q_text, ex_val)

        questions_list.append({
            'id': det_id,
            'sourceId': 'MDCAT_SOURCE_V1',
            'sourceType': 'ORIGINAL_PDF',
            'subjectId': subject_id,
            'subjectName': subject_name,
            'chapterNumber': idx + 1,
            'subjectChapterIndex': subject_chapter_index,
            'chapterId': chapter_id,
            'chapterTitle': chapter_title,
            'questionNumber': qnum,
            'questionText': q_text,
            'optionA': opt_a,
            'optionB': opt_b,
            'optionC': opt_c,
            'optionD': opt_d,
            'correctOption': ak_val,
            'explanation': ex_val,
            'explanationStatedKey': stated_key or ak_val,
            'validationStatus': val_status,
            'pdfPage': q_obj['page'],
            'questionType': q_type,
            'difficulty': diff,
            'contentHash': c_hash
        })

    chapters_summary.append({
        'chapterNumber': idx + 1,
        'subjectId': subject_id,
        'subjectName': subject_name,
        'subjectChapterIndex': subject_chapter_index,
        'chapterId': chapter_id,
        'chapterTitle': chapter_title,
        'expectedQuestions': 150,
        'importedQuestions': len(qs),
        'linkedAnswerKeys': len(aks),
        'linkedExplanations': len(exs),
        'conflictsCount': chapter_conflicts,
        'startPage': start_page,
        'endPage': end_page,
        'validationStatus': 'PASS' if len(qs) == 150 and len(aks) == 150 and len(exs) == 150 else 'FAIL'
    })

os.makedirs('data', exist_ok=True)
now_iso = datetime.now(timezone.utc).isoformat()
output = {
    'sourceMetadata': {
        'sourceId': 'MDCAT_SOURCE_V1',
        'sourceVersion': 1,
        'fileName': 'MDCAT Complete MCQs - Ek PDF, 61 Chapters, 9150 MCQs.pdf',
        'filePath': '/assets/aistudio/MDCAT_Complete_MCQs_-_Ek_PDF__61_Chapters__9150_MCQs_103f15d3.pdf',
        'fileHash': file_hash,
        'totalPages': len(page_ids),
        'ingestionTimestamp': now_iso,
        'parserVersion': '1.0.0-cid-cmap',
        'validationVersion': '1.0.0'
    },
    'ingestionReport': {
        'sourceId': 'MDCAT_SOURCE_V1',
        'expectedChapters': 61,
        'importedChapters': len(chapters_summary),
        'expectedQuestions': 9150,
        'importedQuestions': len(questions_list),
        'missingCount': 9150 - len(questions_list),
        'duplicateCount': duplicate_count,
        'malformedCount': 0,
        'unlinkedAnswerKeys': 0,
        'unlinkedExplanations': 0,
        'conflictingRecordsCount': len(conflict_records),
        'validationStatus': 'PASS' if len(chapters_summary) == 61 and len(questions_list) == 9150 else 'FAIL',
        'generatedAt': now_iso,
        'subjectBreakdown': {
            s_id: {
                'chapters': sum(1 for c in chapters_summary if c['subjectId'] == s_id),
                'questions': sum(1 for q in questions_list if q['subjectId'] == s_id),
            }
            for s_id in ('logical-reasoning', 'english', 'physics', 'chemistry', 'biology')
        },
        'chapters': chapters_summary,
        'conflicts': conflict_records[:100]
    },
    'questions': questions_list
}

with open('data/mdcat_pdf_source_v1.json', 'w', encoding='utf-8') as f:
    json.dump(output, f, ensure_ascii=False)

print('Saved data/mdcat_pdf_source_v1.json successfully!')
print('Total chapters:', len(chapters_summary), 'Total questions:', len(questions_list), 'Conflicts:', len(conflict_records))
print('Subject breakdown:', json.dumps(output['ingestionReport']['subjectBreakdown']))
print('Sample ID:', questions_list[0]['id'])
print('Sample Physics Q144:', [q['id'] for q in questions_list if 'WORK-AND-ENERGY-144' in q['id']])
