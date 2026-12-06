"""Typed exceptions for the REVALORIS AI subsystem."""


class AIServiceError(Exception):
    """Base error for failures inside the AI subsystem."""


class AIProviderConfigurationError(AIServiceError):
    """Raised when required Gemini/ADK configuration is missing."""


class AIProviderTimeoutError(AIServiceError):
    """Raised when the upstream AI provider times out or fails."""


class AIOutputValidationError(AIServiceError):
    """Raised when model output is malformed or violates AI contract rules."""


class AIAuthorizationError(AIServiceError):
    """Raised when an AI tool call lacks valid actor authorization."""
