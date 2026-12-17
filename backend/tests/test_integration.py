"""End-to-end backend integration tests wiring FastAPI orchestration to real verification rules."""

from __future__ import annotations

import asyncio
import json

import httpx
import pytest

from app import main
from app.semantic.param2 import DIMENSION, Param2Client


def _unit_vec(axis: int) -> list[float]:
    vec = [0.0] * DIMENSION
    vec[axis] = 1.0
    return vec


def _mixed_vec(axis_a: int, w_a: float, axis_b: int, w_b: float) -> list[float]:
    vec = [0.0] * DIMENSION
    vec[axis_a] = w_a
    vec[axis_b] = w_b
    return vec


def _run_api(method: str, path: str, **kwargs) -> httpx.Response:
    async def _call() -> httpx.Response:
        async with main.app.router.lifespan_context(main.app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=main.app), base_url="http://test"
            ) as client:
                return await client.request(method, path, **kwargs)

    return asyncio.run(_call())


def test_real_verifier_loaded_and_invoked_on_government_audit(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify load_verifier() loads app.verification.rules without mocks on POST /api/audit."""
    verifier = main.load_verifier()
    assert callable(verifier.verify_pair)
    assert callable(verifier.classify_rights)

    # 3 source clauses + 2 target clauses = 5 embeddings:
    # s1 <-> t1: cosine 1.0 (matched, Rs. 50000 vs ரூ. 5000 -> AMOUNT_MISMATCH + BENEFIT)
    # s2 <-> t2: cosine 1.0 (matched, Jan 31, 2027 vs ஜனவரி 15, 2027 -> DATE_MISMATCH + OPPORTUNITY)
    # s3 -> unmatched missing_target (fee waiver -> MISSING_CLAUSE + BENEFIT)
    vectors = [
        _unit_vec(0),  # s1
        _unit_vec(1),  # s2
        _unit_vec(2),  # s3
        _unit_vec(0),  # t1
        _unit_vec(1),  # t2
    ]

    def handle(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content)
        data = [
            {"index": idx, "embedding": vectors[idx]}
            for idx, _ in enumerate(payload["input"])
        ]
        return httpx.Response(200, json={"data": data})

    def from_env(cls):
        return cls(
            "sk-integration-test",
            "https://param2.test/v1",
            transport=httpx.MockTransport(handle),
        )

    monkeypatch.setattr(Param2Client, "from_env", classmethod(from_env))

    response = _run_api(
        "POST",
        "/api/audit",
        json={
            "source_text": (
                "## Benefits\n"
                "The annual scholarship is Rs. 50,000.\n"
                "Applications must be submitted before January 31, 2027.\n"
                "The application fee is waived."
            ),
            "target_text": (
                "## நிதியுதவி\n"
                "வருடாந்திர உதவித்தொகை ரூ. 5,000 ஆகும்.\n"
                "விண்ணப்பங்களை ஜனவரி 15, 2027-க்குள் சமர்ப்பிக்க வேண்டும்."
            ),
            "source_language": "en",
            "target_language": "ta",
            "document_type": "government",
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert len(body["similarity_matrix"]) == 3
    assert len(body["similarity_matrix"][0]) == 2
    assert body["coverage"]["matched_count"] == 2
    assert body["coverage"]["missing_source_counterpart_count"] == 1
    assert body["coverage"]["reference_pct"] == 66.7
    assert body["coverage"]["target_pct"] == 100.0
    assert body["coverage"]["sections"] == [
        {"section": "Benefits", "source_total": 3, "matched_count": 2, "reference_pct": 66.7}
    ]

    findings_by_type = {
        f["type"]: f
        for row in body["alignments"]
        for f in row["findings"]
    }
    assert findings_by_type["AMOUNT_MISMATCH"]["severity"] == "high"
    assert findings_by_type["AMOUNT_MISMATCH"]["rights_impact"] == "BENEFIT"
    assert findings_by_type["DATE_MISMATCH"]["severity"] == "high"
    assert findings_by_type["DATE_MISMATCH"]["rights_impact"] == "OPPORTUNITY"
    assert findings_by_type["MISSING_CLAUSE"]["rights_impact"] == "BENEFIT"


def test_real_verifier_wikipedia_mode_nulls_rights_and_downgrades_severity(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Ensure real verification + orchestration enforce Wikipedia rules and uncertain handling."""
    # s1 <-> t1: cosine 1.0 (matched, 2,381 poems vs 2,400 poems -> NUMBER_MISMATCH)
    # s2 <-> t2: cosine 0.72 (< 0.80 confident -> uncertain -> REVIEW_REQUIRED)
    vectors = [
        _unit_vec(0),
        _unit_vec(1),
        _unit_vec(0),
        _mixed_vec(1, 0.72, 2, 0.693974),
    ]

    def handle(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content)
        data = [
            {"index": idx, "embedding": vectors[idx]}
            for idx, _ in enumerate(payload["input"])
        ]
        return httpx.Response(200, json={"data": data})

    def from_env(cls):
        return cls(
            "sk-integration-test",
            "https://param2.test/v1",
            transport=httpx.MockTransport(handle),
        )

    monkeypatch.setattr(Param2Client, "from_env", classmethod(from_env))

    response = _run_api(
        "POST",
        "/api/audit",
        json={
            "source_text": (
                "The Sangam corpus contains 2,381 poems.\n"
                "Scholarship grants in ancient academies were Rs. 50,000."
            ),
            "target_text": (
                "சங்க இலக்கியத் தொகுப்பில் 2,400 பாடல்கள் உள்ளன.\n"
                "உதவித்தொகை ரூ. 5,000."
            ),
            "source_language": "en",
            "target_language": "ta",
            "document_type": "wikipedia",
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["coverage"]["matched_count"] == 1
    assert body["coverage"]["uncertain_count"] == 1
    assert body["coverage"]["reference_pct"] == 50.0
    assert body["coverage"]["sections"] == []

    statuses = [row["status"] for row in body["alignments"]]
    assert statuses == ["matched", "uncertain"]
    assert body["alignments"][0]["findings"][0]["type"] == "NUMBER_MISMATCH"
    assert body["alignments"][0]["findings"][0]["severity"] == "medium"
    assert body["alignments"][1]["findings"][0]["type"] == "REVIEW_REQUIRED"

    for row in body["alignments"]:
        for finding in row["findings"]:
            assert finding["rights_impact"] is None
            assert finding["severity"] != "high"
