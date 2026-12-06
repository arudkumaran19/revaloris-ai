"""Google ADK runtime execution helper with timeout and safe logging."""

from __future__ import annotations

import asyncio
import logging
import os
import time
from typing import Protocol
from uuid import UUID, uuid4

from google.adk.agents import LlmAgent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from pydantic import BaseModel

from app.ai.exceptions import AIProviderConfigurationError, AIProviderTimeoutError
from app.core.config import settings

logger = logging.getLogger(__name__)

APP_NAME = "revaloris_ai"
DEFAULT_AI_TIMEOUT_SECONDS = 30.0


class AgentTextRunner(Protocol):
    """Protocol for executing an ADK LlmAgent and returning raw structured text."""

    async def run(
        self,
        *,
        agent: LlmAgent,
        user_message: str,
        actor_id: UUID | None = None,
        resource_id: str | None = None,
    ) -> str: ...


def build_llm_agent(
    *,
    name: str,
    instruction: str,
    output_schema: type[BaseModel] | None = None,
    output_key: str | None = None,
    description: str = "",
) -> LlmAgent:
    """Create a Google ADK LlmAgent using the configured environment model name."""
    model_name = settings.gemini_model.strip()
    if not model_name:
        raise AIProviderConfigurationError("GEMINI_MODEL configuration is required")

    return LlmAgent(
        name=name,
        model=model_name,
        description=description or name,
        instruction=instruction,
        output_schema=output_schema,
        output_key=output_key,
    )


class GoogleADKTextRunner:
    """Default Google ADK Runner backed by Gemini API and InMemorySessionService."""

    def __init__(self, timeout_seconds: float = DEFAULT_AI_TIMEOUT_SECONDS) -> None:
        self._timeout_seconds = timeout_seconds

    async def run(
        self,
        *,
        agent: LlmAgent,
        user_message: str,
        actor_id: UUID | None = None,
        resource_id: str | None = None,
    ) -> str:
        api_key = settings.google_api_key.strip()
        if not api_key:
            raise AIProviderConfigurationError(
                "GOOGLE_API_KEY is not configured for Gemini/ADK execution"
            )
        if not os.environ.get("GOOGLE_API_KEY"):
            os.environ["GOOGLE_API_KEY"] = api_key

        started = time.perf_counter()
        session_service = InMemorySessionService()
        user_key = str(actor_id) if actor_id is not None else "system"
        session_id = str(uuid4())

        async def _execute() -> str:
            await session_service.create_session(
                app_name=APP_NAME,
                user_id=user_key,
                session_id=session_id,
                state={},
            )
            runner = Runner(
                agent=agent,
                app_name=APP_NAME,
                session_service=session_service,
            )
            content = types.Content(
                role="user",
                parts=[types.Part.from_text(text=user_message)],
            )
            final_text = ""
            async for event in runner.run_async(
                user_id=user_key,
                session_id=session_id,
                new_message=content,
            ):
                if event.is_final_response() and event.content and event.content.parts:
                    texts = [part.text for part in event.content.parts if part.text]
                    if texts:
                        final_text = "\n".join(texts)
            return final_text

        try:
            output = await asyncio.wait_for(_execute(), timeout=self._timeout_seconds)
        except TimeoutError as exc:
            duration_ms = int((time.perf_counter() - started) * 1000)
            logger.warning(
                "ai_invocation_timeout agent=%s actor_id=%s resource_id=%s duration_ms=%d",
                agent.name,
                user_key,
                resource_id or "-",
                duration_ms,
            )
            raise AIProviderTimeoutError("AI provider request timed out") from exc
        except AIProviderConfigurationError:
            raise
        except Exception as exc:
            duration_ms = int((time.perf_counter() - started) * 1000)
            logger.error(
                "ai_invocation_failed agent=%s actor_id=%s resource_id=%s "
                "duration_ms=%d error_type=%s",
                agent.name,
                user_key,
                resource_id or "-",
                duration_ms,
                type(exc).__name__,
            )
            raise AIProviderTimeoutError("AI provider invocation failed") from exc

        duration_ms = int((time.perf_counter() - started) * 1000)
        logger.info(
            "ai_invocation_completed agent=%s actor_id=%s resource_id=%s duration_ms=%d outcome=ok",
            agent.name,
            user_key,
            resource_id or "-",
            duration_ms,
        )
        return output
