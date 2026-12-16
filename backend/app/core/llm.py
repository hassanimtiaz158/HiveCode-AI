import json
import logging
import re
from typing import Any, Dict, Optional, Tuple

import httpx

from app.core.config import settings

logger = logging.getLogger("app.core.llm")


def get_effective_llm_config() -> Tuple[str, str, str, str]:
    """
    Determines provider, model, api_key, and base_url automatically.
    - If key starts with 'sk-ant-' -> Anthropic (Claude)
    - If key starts with 'gsk_'    -> Groq (Qwen 3 / Llama)
    - Otherwise                    -> OpenRouter (Qwen)
    """
    api_key = (
        settings.anthropic_api_key
        or settings.llm_api_key
        or settings.qwen_api_key
        or ""
    ).strip()

    configured_model = (settings.llm_model or "").strip()

    # Detect provider strictly from API key prefix
    if api_key.startswith("sk-ant-"):
        provider = "anthropic"
        model = configured_model if configured_model.startswith("claude") else "claude-3-5-sonnet-20241022"
        base_url = "https://api.anthropic.com/v1"
    elif api_key.startswith("gsk_") or (not api_key and settings.groq_api_key):
        provider = "groq"
        if not api_key:
            api_key = settings.groq_api_key.strip()
        # Ensure Groq keys always hit Groq endpoint (never OpenRouter default)
        if settings.llm_base_url and "groq.com" in settings.llm_base_url:
            base_url = settings.llm_base_url
        else:
            base_url = "https://api.groq.com/openai/v1"
        # Map OpenRouter-style slugs to live Groq Qwen model
        if not configured_model or ":free" in configured_model or "qwen-2.5-coder" in configured_model:
            model = "qwen/qwen3.8-27b"
        else:
            model = configured_model
    else:
        provider = "qwen"
        model = configured_model if configured_model else "qwen/qwen-2.5-coder-32b-instruct:free"
        base_url = settings.llm_base_url or "https://openrouter.ai/api/v1"

    return provider, model, api_key, base_url


def clean_json_text(text: str) -> str:
    """Strip reasoning tags and markdown code fence wrappers from LLM output."""
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE).strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    return text.strip()


async def call_llm(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
    json_mode: bool = True,
    fallback_data: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any] | str:
    """
    Unified LLM invocation wrapper.
    Seamlessly switches between Qwen (development) and Claude (production)
    based solely on the API key provided.
    """
    provider, model, api_key, base_url = get_effective_llm_config()
    logger.info(f"[LLM-OBSERVABILITY] Invoking LLM: provider='{provider}', model='{model}'")

    if not api_key:
        logger.info("[LLM-OBSERVABILITY] No LLM_API_KEY detected; using deterministic heuristic fallback.")
        return fallback_data if (json_mode and fallback_data is not None) else (json.dumps(fallback_data) if fallback_data else "OK")

    try:
        raw_response_text = ""

        if provider == "anthropic":
            from anthropic import AsyncAnthropic

            client = AsyncAnthropic(api_key=api_key)
            response = await client.messages.create(
                model=model,
                max_tokens=2500,
                temperature=temperature,
                system=system_prompt,
                messages=[{"role": "user", "content": user_prompt}],
            )
            if response.content and len(response.content) > 0:
                raw_response_text = response.content[0].text

        else:
            # Qwen / Llama via OpenAI-compatible endpoint (Groq or OpenRouter)
            headers = {
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "HTTP-Referer": "https://voicetowebsite.ai",
                "X-Title": "Voice-to-Website AI",
            }
            payload: Dict[str, Any] = {
                "model": model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": temperature,
            }
            if json_mode:
                payload["response_format"] = {"type": "json_object"}

            url = f"{base_url.rstrip('/')}/chat/completions"
            async with httpx.AsyncClient(timeout=45.0) as http_client:
                res = await http_client.post(url, headers=headers, json=payload)
                res.raise_for_status()
                data = res.json()
                raw_response_text = data["choices"][0]["message"]["content"]

        if json_mode:
            cleaned = clean_json_text(raw_response_text)
            try:
                return json.loads(cleaned)
            except json.JSONDecodeError:
                # Attempt regex search for embedded JSON object
                match = re.search(r"\{.*\}", cleaned, re.DOTALL)
                if match:
                    return json.loads(match.group(0))
                logger.warning(f"[LLM-OBSERVABILITY] JSON parse failed for output: {raw_response_text[:100]}... using fallback")
                return fallback_data if fallback_data is not None else {"raw": raw_response_text}

        return re.sub(r"<think>[\s\S]*?</think>", "", raw_response_text, flags=re.IGNORECASE).strip()

    except Exception as exc:
        logger.warning(f"[LLM-OBSERVABILITY] LLM call to '{provider}' failed ({exc}); applying fallback response.")
        if json_mode and fallback_data is not None:
            return fallback_data
        raise exc
