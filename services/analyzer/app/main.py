"""DEVSCOPE Analyzer service (Phase 1 skeleton).

Boundary: apps/api (TypeScript Worker) calls this service over HTTP
with a shared secret header. Evidence in -> score breakdown out.
Per-source analysis and AI writing land in Phase 3-4; AI must write
only from evidence, never invent facts.
"""
from fastapi import FastAPI
from pydantic import BaseModel, Field

from .scoring import score

app = FastAPI(title="devscope-analyzer", version="0.1.0")


class EvidenceItem(BaseModel):
    source: str
    kind: str
    payload: dict = Field(default_factory=dict)
    provenance: str
    captured_at: str


class AnalyzeRequest(BaseModel):
    student_id: str
    evidence: list[EvidenceItem] = Field(default_factory=list)
    # Phase 1 stub: caller supplies per-component fractions directly.
    # Phase 3 replaces this with fractions derived from evidence.
    fractions: dict[str, float | None] = Field(default_factory=dict)


@app.get("/health")
def health() -> dict:
    return {"ok": True, "service": "devscope-analyzer"}


@app.post("/analyze")
def analyze(req: AnalyzeRequest) -> dict:
    # TODO(phase3): verify ANALYZER_SHARED_SECRET header; derive
    # fractions from req.evidence per source; attach evidence refs.
    result = score(req.fractions)
    return {"student_id": req.student_id, "evidence_count": len(req.evidence), **result}
