# BriefReady frontend

Run: open the folder in VS Code, then `python -m http.server 5500` and visit http://localhost:5500
Files: api.js (network), logic.js (data), app.js (UI), tests/test_ui.py (user flows).
Demo mode (`USE_DEMO = true` in api.js) works only with the two sample messages.

## Backend contract
POST /api/review  body: {"message": "..."}

    {"score": 30,
     "confirmed": [{"text": "...", "quote": "..."}],
     "unclear":   [{"quote": "...", "note": "...", "question": "..."}],
     "missing":   [{"item": "...", "question": "...", "must": true}]}

If the page and FastAPI run on different ports, the backend needs CORSMiddleware
with allow_origins=["http://localhost:5500"].

## Click-to-highlight hook
Clicking a Confirmed or Unclear card fires `briefready:select` on `document`;
`event.detail` is the quote.
