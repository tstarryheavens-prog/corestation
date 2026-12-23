#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Shared Zero-Quota-First LLM client for CoreStation watchers.
Routing order:
  1. KamiKaze Auto-Cluster :4001 (model="tier-heavy")
  2. KamiKaze Auto-Cluster :4001 (model="auto-cluster")
  3. Direct local GPU 0 YASAKANI :47832 (outside quiet hours 23:00-07:00)
  4. Direct local Mac M2 Max 64GB MLX :11435
  5. Gemini (gemini-4-hydrogen) only as last resort if gemini_api_key is provided
"""

from __future__ import annotations

import json
import os
import re
import ssl
import urllib.error
import urllib.request
from datetime import datetime


_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>|\[THINK\].*?\[/THINK\]", re.DOTALL | re.IGNORECASE)
_THINK_OPEN_RE = re.compile(r"<think>.*$|\[THINK\].*$", re.DOTALL | re.IGNORECASE)


def _ssl_ctx() -> ssl.SSLContext:
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl._create_unverified_context()


def _strip_thinking(text: str) -> str:
    cleaned = _THINK_BLOCK_RE.sub("", text or "")
    cleaned = _THINK_OPEN_RE.sub("", cleaned)
    return cleaned.strip()


def _is_quiet_hours() -> bool:
    hour = datetime.now().hour
    return hour >= 23 or hour < 7


def _call_openai_compat(
    name: str,
    url: str,
    model: str,
    prompt: str,
    *,
    api_key: str = "sk-local",
    max_tokens: int = 8192,
    timeout: int = 300,
    temperature: float = 0.7,
    label: str = "",
    extra_body: dict | None = None,
) -> str | None:
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max(256, min(int(max_tokens), 8192)),
        "temperature": temperature,
    }
    if extra_body:
        payload.update(extra_body)

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    req = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    started = datetime.now()
    try:
        with urllib.request.urlopen(req, context=_ssl_ctx(), timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print(f"⚠️ [{name}] HTTP {e.code}{label}: {e.reason}")
        return None
    except Exception as e:
        print(f"⚠️ [{name}] 接続エラー{label}: {e}")
        return None

    choices = data.get("choices") or []
    if not choices:
        print(f"⚠️ [{name}] 候補なし{label}")
        return None

    msg = choices[0].get("message") or {}
    raw_content = msg.get("content") or ""
    if isinstance(raw_content, list):
        raw_content = "".join(
            part.get("text", "") if isinstance(part, dict) else str(part)
            for part in raw_content
        )
    text = _strip_thinking(str(raw_content))
    elapsed = (datetime.now() - started).total_seconds()
    usage = data.get("usage") or {}
    used_model = data.get("model") or model
    print(
        f"🧠 [{name}] 応答{label}: {len(text)} 文字 / {elapsed:.1f}s "
        f"(model={used_model}, finish={choices[0].get('finish_reason')}, "
        f"tokens={usage.get('completion_tokens', '?')}/{usage.get('total_tokens', '?')})"
    )
    if len(text) < 50:
        print(f"⚠️ [{name}] 応答が短すぎるため次バックエンドへ切替{label} (len={len(text)})")
        return None
    return text


def _call_gemini(
    prompt: str,
    api_key: str,
    *,
    max_output_tokens: int = 16000,
    timeout: int = 300,
    temperature: float = 0.7,
    label: str = "",
) -> str | None:
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": max_output_tokens,
        },
    }
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    started = datetime.now()
    try:
        with urllib.request.urlopen(req, context=_ssl_ctx(), timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print(f"⚠️ [Gemini] HTTP {e.code}{label}: {e.reason}")
        return None
    except Exception as e:
        print(f"⚠️ [Gemini] 呼び出しエラー{label}: {e}")
        return None

    candidates = data.get("candidates") or []
    if not candidates:
        block = (data.get("promptFeedback") or {}).get("blockReason", "n/a")
        print(f"⚠️ [Gemini] 候補なし{label} (blockReason={block})")
        return None

    parts = (candidates[0].get("content") or {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts).strip()
    elapsed = (datetime.now() - started).total_seconds()
    usage = data.get("usageMetadata") or {}
    print(
        f"🧠 [Gemini] 応答{label}: {len(text)} 文字 / {elapsed:.1f}s "
        f"(finish={candidates[0].get('finishReason')}, "
        f"tokens={usage.get('candidatesTokenCount', '?')}/{usage.get('totalTokenCount', '?')})"
    )
    return text if len(text) >= 50 else None


def call_llm_text(
    prompt: str,
    max_output_tokens: int = 16000,
    timeout: int = 300,
    temperature: float = 0.7,
    label: str = "",
    gemini_api_key: str = "",
) -> str | None:
    """Zero-Quota-First LLM call across KamiKaze -> local GPUs -> Gemini."""
    max_local_tokens = min(int(max_output_tokens), 8192)
    routes: list[tuple[str, str, str, str, dict | None]] = [
        (
            "KamiKaze:tier-heavy",
            "http://127.0.0.1:4001/v1/chat/completions",
            "tier-heavy",
            "sk-local",
            {"reasoning_effort": "low"},
        ),
        (
            "KamiKaze:auto-cluster",
            "http://127.0.0.1:4001/v1/chat/completions",
            "auto-cluster",
            "sk-local",
            {"reasoning_effort": "low"},
        ),
    ]
    if not _is_quiet_hours():
        routes.append((
            "YASAKANI",
            "http://127.0.0.1:47832/v1/chat/completions",
            "qwen4-35b-a3b-yasakani",
            os.environ.get("YASAKANI_API_KEY", "sk-local-z790al"),
            {"reasoning_effort": "low"},
        ))
    routes.append((
        "Mac-M2Max-MLX",
        "http://100.81.110.99:11435/v1/chat/completions",
        "mlx-community/Qwen4-35B-A3B-oQ4e-mtp",
        "sk-local",
        None,
    ))

    for name, url, model, key, extra in routes:
        res = _call_openai_compat(
            name,
            url,
            model,
            prompt,
            api_key=key,
            max_tokens=max_local_tokens,
            timeout=timeout,
            temperature=temperature,
            label=label,
            extra_body=extra,
        )
        if res:
            return res

    gkey = (gemini_api_key or "").strip()
    if gkey:
        return _call_gemini(
            prompt,
            gkey,
            max_output_tokens=max_output_tokens,
            timeout=timeout,
            temperature=temperature,
            label=label,
        )
    return None
