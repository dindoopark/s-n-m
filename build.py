#!/usr/bin/env python3
"""
DOCX 매뉴얼을 site/data.js 와 site/images/ 로 변환.

사용:
    pip3 install --user mammoth
    python3 build.py [원본.docx]

기본 입력 파일: '선임간호사 leadership training program 업무매뉴얼_최종.docx'
"""
import sys, os, re, json, glob

try:
    import mammoth
except ImportError:
    sys.exit("mammoth 미설치. `pip3 install --user mammoth` 후 다시 실행.")

DEFAULT_DOCX = "선임간호사 leadership training program 업무매뉴얼_최종.docx"
SITE_DIR = "docs"
IMG_DIR = os.path.join(SITE_DIR, "images")

SECTION_DEFS = [
    ("1",  "Ⅰ", "책임/선임 간호사 기본 업무", r"<p><strong>Ⅰ\.\s*책임/선임 간호사 기본 업무</strong></p>"),
    ("2",  "Ⅱ", "원무 관련 업무",              r"<p><strong>Ⅱ\.\s*원무 관련 업무</strong></p>"),
    ("3",  "Ⅲ", "퇴원 관련 업무",              r"<p><strong>Ⅲ\.\s*퇴원 관련 업무</strong></p>"),
    ("4",  "Ⅳ", "전원 관련 업무",              r"<p><strong>Ⅳ\.\s*전원 관련 업무</strong></p>"),
    ("5",  "Ⅴ", "검사 관련 업무",              r"<p><strong>Ⅴ\.\s*검사 관련 업무</strong></p>"),
    ("6",  "Ⅵ", "장비 관련 업무",              r"<p><strong>Ⅵ\.\s*장비관련 업무</strong></p>"),
    ("7",  "Ⅶ", "응급수혈 프로세스",          r"<p><strong>Ⅶ\.\s*응급수혈 프로세스</strong></p>"),
    ("8",  "Ⅷ", "마약 관리 업무",              r"<p><strong>Ⅷ\.\s*마약 관리 업무</strong></p>"),
    ("9",  "Ⅸ", "격리병실 환자 관리",          r"<p><strong>Ⅸ\.\s*격리병실 환자 관리"),
    ("10", "Ⅹ", "연명의료중단등결정(POLST)",   r"<strong>Ⅹ\.\s*연명의료중단등결정\(POLST\)</strong>"),
    ("11", "XI", "협조전, CRS2 작성 방법",      r"<p><strong>XI\.\s*협조전, CRS2 작성 방법</strong></p>"),
    ("12", "XII", "민원 발생 시 프로세스",      r"<p><strong>XII\.\s*민원 발생시 프로세스</strong></p>"),
    ("13", "XIII", "CS 교육안",                  r"<p><strong>XIII\.\s*CS교육안"),
]

def main():
    src = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_DOCX
    if not os.path.exists(src):
        sys.exit(f"입력 파일 없음: {src}")

    os.makedirs(IMG_DIR, exist_ok=True)
    # 기존 이미지 정리
    for f in glob.glob(os.path.join(IMG_DIR, "*")):
        os.remove(f)

    idx = {"n": 0}
    def conv(image):
        idx["n"] += 1
        ext = (image.content_type or "image/png").split("/")[-1]
        if ext == "jpeg": ext = "jpg"
        name = f"img_{idx['n']:03d}.{ext}"
        with image.open() as f:
            data = f.read()
        with open(os.path.join(IMG_DIR, name), "wb") as out:
            out.write(data)
        return {"src": f"images/{name}"}

    print(f"[1/3] DOCX 변환 중: {src}")
    with open(src, "rb") as f:
        result = mammoth.convert_to_html(f, convert_image=mammoth.images.img_element(conv))
    html = result.value
    print(f"      이미지 {idx['n']}장 추출")

    print("[2/3] 섹션 분할 중")
    positions = []
    for sid, roman, title, pat in SECTION_DEFS:
        m = re.search(pat, html[3700:])
        if not m:
            print(f"      ! 섹션 못찾음: {sid} {title}")
            positions.append(None); continue
        positions.append((sid, roman, title, 3700 + m.start(), 3700 + m.end()))

    sections = []
    for i, p in enumerate(positions):
        if p is None: continue
        sid, roman, title, start, end = p
        next_start = next((q[3] for q in positions[i+1:] if q), len(html))
        body = html[end:next_start]
        # subtopics
        subs = []
        for m in re.finditer(r"<li><strong>([^<]{1,40})</strong>", body):
            t = m.group(1).strip().rstrip(".")
            if t and t not in subs and not t.isdigit():
                subs.append(t)
        for m in re.finditer(r"<p><strong>(\d+\.\s*[^<]{1,40})</strong></p>", body):
            t = m.group(1).strip().rstrip(".")
            if t and t not in subs:
                subs.append(t)
        plain = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", body)).strip()
        sections.append({
            "id": sid, "roman": roman, "title": title,
            "html": body, "subtopics": subs[:6], "plain": plain
        })

    print("[3/3] data.js 생성")
    out = "window.MANUAL_DATA = " + json.dumps(sections, ensure_ascii=False) + ";\n"
    with open(os.path.join(SITE_DIR, "data.js"), "w", encoding="utf-8") as f:
        f.write(out)
    print(f"      섹션 {len(sections)}개, {len(out):,} bytes")
    print("완료.")

if __name__ == "__main__":
    main()
