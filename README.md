# s-n-m

선임간호사 업무매뉴얼 (정적 사이트).

## 사용법

- 웹: GitHub Pages 배포 URL
- 로컬: `site/index.html` 더블클릭 또는
  ```bash
  cd site && python3 -m http.server 8000
  # http://localhost:8000
  ```

## 구조

```
site/
├── index.html       메인 페이지
├── styles.css       스타일
├── app.js           검색·라우팅 로직
├── data.js          섹션 본문 데이터 (자동 생성)
└── images/          본문 이미지
```

## 갱신

원본 매뉴얼(.docx)이 바뀐 경우:

```bash
python3 build.py
```

→ `site/data.js`, `site/images/` 자동 재생성. 그 다음 git commit/push.
