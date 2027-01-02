# BriefReady

Turns a messy client message into a clear, editable project brief, without guessing what the client meant.

**Live demo:** https://bbi-sg4d.netlify.app

## Features
- Sorts the message into Confirmed, Unclear and Missing
- Quotes the client's own words, and drops quotes that don't match
- Editable brief, deliverables checklist and client questions
- One-click copy
- Saves your work in your browser

## Tech stack
HTML, CSS, JavaScript, Python, FastAPI, Gemini 3.5 Flash-Lite

## Run locally
1. `pip install -r backend/requirements.txt`
2. Create `backend/.env` with `GEMINI_API_KEY=your_key`
3. `python -m uvicorn backend.main:app --reload`
4. Open http://127.0.0.1:8000

## Privacy
Messages are sent to Google's Gemini API for analysis. We don't store them in a database.

## Team AGNISHAKTI
- Kavya Gangwar: Team lead, backend
- Krishna Gupta: Frontend and UI
- Shristi Singh: Integration, testing and deployment
- Riddhi Gangwar: Risk analysis, prompt and pitch

## Disclosures
Uses the Gemini API, FastAPI, Google Fonts and AI coding assistance.
