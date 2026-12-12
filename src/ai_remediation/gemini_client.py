"""Vertex AI Gemini client for structured InfraGraph remediation plans."""
from __future__ import annotations

import os
from functools import lru_cache

from .prompt_builder import build_remediation_prompt
from .qwen_client import _check_required_fields, _extract_json_from_text
from .response_schema import empty_remediation_output


DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"
DEFAULT_GEMINI_LOCATION = "us-central1"
DEFAULT_GEMINI_TIMEOUT = 60


@lru_cache(maxsize=1)
def _adc_runtime() -> tuple[bool, str, str]:
    """Resolve ADC once; metadata-backed credential discovery can be relatively slow."""
    try:
        import google.auth

        credentials, project = google.auth.default()
        return (
            credentials is not None,
            type(credentials).__name__ if credentials is not None else "",
            str(project or ""),
        )
    except Exception:
        return False, "", ""


def get_gemini_runtime_config(
    *,
    project: str | None = None,
    location: str | None = None,
    model: str | None = None,
    timeout: int | str | None = None,
) -> dict:
    """Resolve Vertex AI Gemini settings, using ADC for the project fallback."""
    resolved_project = (
        project
        or os.environ.get("INFRAGRAPH_GEMINI_PROJECT")
        or os.environ.get("GOOGLE_CLOUD_PROJECT")
        or os.environ.get("GCP_PROJECT_ID")
        or ""
    )
    credentials_available, credentials_type, adc_project = _adc_runtime()
    resolved_project = resolved_project or adc_project

    resolved_location = (
        location
        or os.environ.get("INFRAGRAPH_GEMINI_LOCATION")
        or os.environ.get("GOOGLE_CLOUD_LOCATION")
        or os.environ.get("GCP_REGION")
        or DEFAULT_GEMINI_LOCATION
    )
    resolved_model = (
        model
        or os.environ.get("INFRAGRAPH_GEMINI_MODEL")
        or os.environ.get("VERTEX_MODEL")
        or DEFAULT_GEMINI_MODEL
    )
    timeout_raw = (
        timeout
        or os.environ.get("INFRAGRAPH_GEMINI_TIMEOUT")
        or DEFAULT_GEMINI_TIMEOUT
    )
    try:
        resolved_timeout = int(timeout_raw)
    except Exception:
        resolved_timeout = DEFAULT_GEMINI_TIMEOUT

    return {
        "project": str(resolved_project),
        "location": str(resolved_location),
        "model": str(resolved_model),
        "timeout": resolved_timeout,
        "credentials_available": credentials_available,
        "credentials_type": credentials_type,
    }


def check_gemini_available() -> bool:
    """Return whether the Vertex Gemini SDK, ADC, and project are configured."""
    try:
        from google import genai  # noqa: F401
    except Exception:
        return False
    config = get_gemini_runtime_config()
    return bool(config["project"] and config["credentials_available"])


def generate_remediation_with_gemini(
    context: dict,
    *,
    project: str | None = None,
    location: str | None = None,
    model: str | None = None,
    timeout: int | None = None,
) -> dict:
    """Generate and validate a remediation plan with Vertex AI Gemini."""
    config = get_gemini_runtime_config(
        project=project,
        location=location,
        model=model,
        timeout=timeout,
    )
    result = {
        "source": "gemini_vertex",
        "model": config["model"],
        "ok": False,
        "response": empty_remediation_output(context.get("scope", "enterprise")),
        "error": "",
        "raw": "",
        "vertex_project": config["project"],
        "vertex_location": config["location"],
    }

    if not config["project"] or not config["credentials_available"]:
        result["error"] = (
            "Vertex AI Gemini is not configured. Application Default Credentials "
            "and a Google Cloud project are required."
        )
        return result

    try:
        from google import genai
        from google.genai import types

        messages = build_remediation_prompt(context)
        system_instruction = "\n\n".join(
            str(message.get("content", ""))
            for message in messages
            if message.get("role") == "system"
        )
        contents = "\n\n".join(
            f"{str(message.get('role', 'user')).upper()}:\n{message.get('content', '')}"
            for message in messages
            if message.get("role") != "system"
        )
        client = genai.Client(
            vertexai=True,
            project=config["project"],
            location=config["location"],
            http_options=types.HttpOptions(timeout=config["timeout"] * 1000),
        )
        response = client.models.generate_content(
            model=config["model"],
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=(
                    system_instruction
                    + "\nReturn only one valid JSON object. Do not include markdown."
                ),
                temperature=float(os.environ.get("INFRAGRAPH_GEMINI_TEMPERATURE", "0.0")),
                max_output_tokens=int(
                    os.environ.get("INFRAGRAPH_GEMINI_MAX_OUTPUT_TOKENS", "3072")
                ),
                response_mime_type="application/json",
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
        content = response.text or ""
        result["raw"] = content
        result["response"] = _extract_json_from_text(content)
        field_error = _check_required_fields(result["response"])
        if field_error:
            result["error"] = f"Gemini response missing required fields: {field_error}"
        else:
            result["ok"] = True
    except Exception as exc:
        result["error"] = f"Gemini generation failed: {exc}"

    return result
