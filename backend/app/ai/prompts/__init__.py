"""Prompt templates for REVALORIS ADK agents."""

from app.ai.prompts.application import build_application_instruction, build_application_user_message
from app.ai.prompts.explanation import build_explanation_instruction, build_explanation_user_message
from app.ai.prompts.extraction import build_extraction_instruction, build_extraction_user_message

__all__ = [
    "build_application_instruction",
    "build_application_user_message",
    "build_explanation_instruction",
    "build_explanation_user_message",
    "build_extraction_instruction",
    "build_extraction_user_message",
]
