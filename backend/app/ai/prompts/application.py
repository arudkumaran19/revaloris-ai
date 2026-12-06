"""Prompt builders for the Grounded Application Discovery Agent."""

from __future__ import annotations

import json
from collections.abc import Sequence

from app.ai.schemas import ApplicationProfileRecord, KnowledgeSourceRecord


def build_application_instruction() -> str:
    """Build the system instruction for curated knowledge-grounded application discovery."""
    return (
        "You are the REVALORIS Application Discovery Assistant.\n"
        "Summarize ONLY the curated, source-verified application profiles supplied in "
        "<curated_knowledge_records>.\n"
        "RULES:\n"
        "1. Always cite the exact source_ids provided with each record.\n"
        "2. Never invent industrial uses, source_ids, test methods, or safety guarantees.\n"
        "3. Highlight required properties, processing requirements, and technical limitations.\n"
        "4. If no curated records are provided, state clearly that no source-verified "
        "application record is currently available in the curated knowledge base.\n"
        "Return valid JSON matching the requested schema."
    )


def build_application_user_message(
    category_code: str,
    profiles: Sequence[ApplicationProfileRecord],
    sources: dict[str, KnowledgeSourceRecord],
) -> str:
    """Serialize grounded profiles and sources for summarization."""
    payload = {
        "category_code": category_code,
        "profiles": [profile.model_dump(mode="json") for profile in profiles],
        "sources": {
            sid: sources[sid].model_dump(mode="json")
            for profile in profiles
            for sid in profile.source_ids
            if sid in sources
        },
    }
    return (
        "<curated_knowledge_records>\n"
        f"{json.dumps(payload, indent=2)}\n"
        "</curated_knowledge_records>"
    )
