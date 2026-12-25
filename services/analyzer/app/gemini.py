"""Gemini API adapter for the DEVSCOPE Analyzer.

Rules (from PLAN.md):
- AI writes ONLY from supplied evidence; never invents facts.
- Provider is behind this adapter so it can be swapped later.
- Key comes from env GEMINI_API_KEY (or AI_API_KEY). Never hardcode,
  never log, never send to the frontend.
- If no key / API fails: caller falls back to rules/templates and
  keeps last-good results. This module raises GeminiUnavailable.
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")
ENDPOINT = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    f"{MODEL}:generateContent"
)


class GeminiUnavailable(RuntimeError):
    pass


def _api_key() -> str:
    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("AI_API_KEY")
    if not key:
        raise GeminiUnavailable("GEMINI_API_KEY not configured")
    return key


def generate_insights(evidence: list[dict], score: dict) -> dict:
    """Return {strengths, gaps, next_steps} grounded in evidence only."""
    prompt = (
        "You are DEVSCOPE's Analyzer. Use ONLY the evidence below. "
        "Never invent facts, projects, skills, or numbers. If evidence "
        "for something is missing, say it is unavailable, not zero. "
        "Reply with JSON only: "
        '{"strengths": [...], "gaps": [...], "next_steps": [...]} '
        "with each item citing its source in parentheses.\n\n"
        f"Score breakdown: {json.dumps(score)}\n"
        f"Evidence: {json.dumps(evidence)[:12000]}"
    )
    body = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
    ).encode()
    req = urllib.request.Request(
        ENDPOINT,
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": _api_key(),
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            payload = json.loads(resp.read())
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
        raise GeminiUnavailable(f"Gemini request failed: {type(e).__name__}") from e
    try:
        text = payload["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)
    except (KeyError, IndexError, json.JSONDecodeError) as e:
        raise GeminiUnavailable("Gemini returned unusable response") from e
