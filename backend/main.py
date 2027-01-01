import os
import json
from pathlib import Path
from typing import Any, cast
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from google import genai
from google.genai import types

env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path)

api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    raise ValueError("GEMINI_API_KEY not found in backend/.env")

client: Any = genai.Client(api_key=api_key)

app = FastAPI(title="BriefReady API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class ReviewRequest(BaseModel):
    message: str

def verify_quotes(original_text: str, items: list[Any]) -> list[dict[str, Any]]:
    valid: list[dict[str, Any]] = []
    source = " ".join(original_text.lower().split())
    for item in items:
        if isinstance(item, dict):
            typed_item = cast(dict[str, Any], item)
            quote_val = typed_item.get("quote", "")
            clean_q = " ".join(str(quote_val).lower().split())
            if clean_q and clean_q in source:
                valid.append(typed_item)
    return valid

def calculate_score(confirmed: int, unclear: int, missing: int) -> int:
    total = confirmed + unclear + missing
    if total == 0:
        return 0
    score = int(((confirmed * 1.0) + (unclear * 0.3)) / total * 100)
    return max(5, min(100, score))

@app.get("/")
def home() -> dict[str, str]:
    return {"status": "BriefReady API is running"}

@app.post("/api/review")
def review_brief(req: ReviewRequest) -> dict[str, Any]:
    text = req.message.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Project request cannot be empty")

    prompt = """
    You are BriefReady, a project scope auditor for freelancers.
    Analyze the client's pasted message and return ONLY valid JSON.
    Never invent or assume unstated details.

    Use this exact JSON format:
    {
      "confirmed": [
        {"text": "clear requirement stated", "quote": "exact words from message"}
      ],
      "unclear": [
        {"quote": "vague word or phrase from message", "note": "why it is unclear", "question": "polite question to clarify it"}
      ],
      "missing": [
        {"item": "missing detail name like Budget or Deadline", "question": "polite question to ask client", "must": true}
      ]
    }
    """

    try:
        res: Any = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=f"Client message:\n{text}",
            config=types.GenerateContentConfig(
                system_instruction=prompt,
                temperature=0.0,
                response_mime_type="application/json",
            ),
        )

        raw_text = str(getattr(res, "text", None) or "{}")
        parsed = json.loads(raw_text)
        data = cast(dict[str, Any], parsed if isinstance(parsed, dict) else {})

        raw_confirmed = data.get("confirmed", [])
        raw_unclear = data.get("unclear", [])
        raw_missing = data.get("missing", [])

        confirmed_list = cast(list[Any], raw_confirmed if isinstance(raw_confirmed, list) else [])
        unclear_list = cast(list[Any], raw_unclear if isinstance(raw_unclear, list) else [])
        missing_list = cast(list[Any], raw_missing if isinstance(raw_missing, list) else [])

        confirmed = verify_quotes(text, confirmed_list)
        unclear = verify_quotes(text, unclear_list)
        score = calculate_score(len(confirmed), len(unclear), len(missing_list))

        return {
            "score": score,
            "confirmed": confirmed,
            "unclear": unclear,
            "missing": missing_list,
        }

    except Exception as e:
        print("BACKEND ERROR:", repr(e))
        raise HTTPException(status_code=500, detail=str(e))
