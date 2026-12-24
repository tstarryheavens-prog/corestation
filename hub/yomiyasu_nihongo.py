#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Yomiyasu -> nihongo proofreading & revision loop + hard leak gate for CoreStation.
Applied automatically before saving/publishing articles in chronicle_watcher.py
and community_watcher.py.
"""
from __future__ import annotations

import re
from typing import Callable

# Deterministic replacements for common LLM foreign-language leaks / glitches
_SIMPLE_REPS: list[tuple[str, str]] = [
    ("意味着、", "を意味し、"),
    ("意味着", "を意味します"),
    ("这样的", "このような"),
    ("这种", "このような"),
    ("另一个の", "もう一つの"),
    ("另一个", "もう一つ"),
    ("噪音", "ノイズ"),
    ("一時的价格", "一時的な価格"),
    ("简单地言うと", "簡単に言うと"),
    ("操作流程", "操作の流れ"),
    ("这么具体的に", "これほど具体的に"),
    ("已经很一般的", "すでに一般的"),
    ("传统的な", "従来の"),
    ("第一个の", "1つ目の"),
    ("第二个の", "2つ目の"),
    ("第三个の", "3つ目の"),
    ("第四个の", "4つ目の"),
    ("的时候、", "のとき、"),
    ("的时候", "のとき"),
    ("游んだり", "遊んだり"),
    ("头に入ってくる", "頭に入ってくる"),
    ("彻底的に", "徹底的に"),
    ("什么是", "とは何でしょう？ "),
    ("所以 so ", "なので、"),
    ("可以说。", "と言えます。"),
    ("…but 大丈夫", "……でも大丈夫"),
    ("僕が普段は", "リコロは普段は"),
    ("僕が", "リコロが"),
    (" когда ", ""),
    ("когда", ""),
]

_CN_LEAK_RE = re.compile(
    r"(?:意味着|这样的|另一个|噪音|游んだり|头に|彻底|什么是|可以说|简单地|操作流程|这么|已经很|的时候|传统的な|第一个|第二个|第三个|第四个|这种|所以 so|[们个么头彻游说简经这])"
)
_CYRILLIC_RE = re.compile(r"[\u0400-\u04ff]+")
_HANGUL_RE = re.compile(r"[\uac00-\ud7af]+")
_RAW_MD_BOLD_RE = re.compile(r"\*\*([^*\n<]{2,80})\*\*")
_REFUSAL_RE = re.compile(
    r"(?:公式アナウンスの本文が提供されていない|外部URLへのアクセスができない|文字数指定と章ごとの目安に矛盾)"
)
_STRAY_EN_RE = re.compile(
    r"(?<=[ぁ-んァ-ヶ一-龥、。])(?:might|many|something|directly|lets|provide|however|because|therefore|although|without|instead|already|actually|really|basically|usually|especially|other factors)(?=[ぁ-んァ-ヶ一-龥、。！？])",
    re.I
)
_PII_RE = re.compile(
    r"(?:\b100\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|\b192\.168\.\d{1,3}\.\d{1,3}\b|\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|/home/miner\b|/Users/[A-Za-z0-9._-]+|miner@)"
)

_YOMIYASU_PROMPT = """あなたは yomiyasu（自然な日本語推敲）の専門編集者です。
以下のHTML本文について、事実・数値・URL・HTMLタグ構造・キャラクター口調（リコロ：自作PC好きの女性技術解説者）を絶対に壊さずに推敲してください。

【ルール】
- AI臭い表現（解像度が高い、手触り、時間を溶かす、革命的、ゲームチェンジャー等の過剰表現）を平易で自然な日本語に言い換える
- 一人称は「リコロ」または「私」に統一（「僕」は使わない）
- 生の Markdown 記法（**太字**）があれば <strong>太字</strong> に直す
- 説明・前置き・コードブロック記法（```）は一切出力せず、修正後の HTML 本文のみを返す

【HTML本文】
{body}
"""

_NIHONGO_PROMPT = """あなたは日本語校正（nihongo）のプロ編集者です。
以下のHTML本文を読み直し、不自然な直訳・中国語簡体字・ロシア語・ハングル・不要な英語接続詞（but/so 等）の混入・行頭の孤立句点を完全に除去して、自然な日本語に整えてください。

【ルール】
- 事実・数値・URL・HTMLタグ構造は維持する
- 説明・前置き・コードブロック記法（```）は一切出力せず、修正後の HTML 本文のみを返す

【HTML本文】
{body}
"""


def deterministic_cleanup(html: str) -> str:
    s = html or ""
    for old, new in _SIMPLE_REPS:
        s = s.replace(old, new)
    s = _RAW_MD_BOLD_RE.sub(r"<strong>\1</strong>", s)
    s = re.sub(r"(<(?:p|li)[^>]*>)\s*。", r"\1", s)
    return s


def audit_japanese_html(html: str) -> list[str]:
    text = re.sub(r"<script.*?</script>|<style.*?</style>", "", html or "", flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    issues: list[str] = []
    if _REFUSAL_RE.search(text):
        issues.append("refusal_leak")
    cy = _CYRILLIC_RE.findall(text)
    if cy:
        issues.append(f"cyrillic({len(cy)})")
    hg = _HANGUL_RE.findall(text)
    if hg:
        issues.append(f"hangul({len(hg)})")
    cn_cp932 = []
    for ch in text:
        if "\u4e00" <= ch <= "\u9fff":
            try:
                ch.encode("cp932")
            except UnicodeEncodeError:
                cn_cp932.append(ch)
    cn = _CN_LEAK_RE.findall(text)
    if cn_cp932 or cn:
        sample = sorted(set(cn_cp932 + cn))[:6]
        issues.append(f"cn_leak({len(cn_cp932) + len(cn)}:{",".join(sample)})")
    md = _RAW_MD_BOLD_RE.findall(text)
    if md:
        issues.append(f"raw_md_bold({len(md)})")
    pii = _PII_RE.findall(text)
    if pii:
        issues.append(f"pii_or_internal_ip({len(pii)})")
    stray = _STRAY_EN_RE.findall(text)
    if stray:
        issues.append(f"stray_en({len(stray)}:{chr(44).join(sorted(set(x.lower() for x in stray))[:5])})")
    return issues


def _strip_code_fence(text: str) -> str:
    t = (text or "").strip()
    t = re.sub(r"^```(?:html)?\s*", "", t, flags=re.I)
    t = re.sub(r"\s*```$", "", t)
    return t.strip()


def polish_yomiyasu_nihongo(
    body_html: str,
    call_llm_fn: Callable[..., str | None] | None = None,
    *,
    label: str = "",
    use_llm: bool = True,
) -> tuple[str, dict]:
    """Run deterministic cleanup -> yomiyasu LLM pass -> nihongo LLM pass -> hard audit gate."""
    passes: list[str] = []
    cur = deterministic_cleanup(body_html)
    passes.append("deterministic")
    orig_len = max(1, len(re.sub(r"<[^>]+>", "", cur)))

    if use_llm and call_llm_fn is not None and orig_len >= 120:
        for step_name, tmpl in (("yomiyasu", _YOMIYASU_PROMPT), ("nihongo", _NIHONGO_PROMPT)):
            try:
                res = call_llm_fn(
                    tmpl.format(body=cur),
                    max_output_tokens=8192,
                    timeout=180,
                    temperature=0.3,
                    label=f" [{step_name}]{label}",
                )
                if res:
                    cand = _strip_code_fence(res)
                    cand_len = len(re.sub(r"<[^>]+>", "", cand))
                    # Safety guard: reject drastically truncated rewrites
                    if cand_len >= orig_len * 0.65 and not _REFUSAL_RE.search(cand):
                        cur = deterministic_cleanup(cand)
                        passes.append(step_name)
                    else:
                        print(f"⚠️ [{step_name}] 長さ不足または拒否文検出のためスキップ ({cand_len}/{orig_len})")
            except Exception as e:
                print(f"⚠️ [{step_name}] 例外のためスキップ: {e}")

    issues = audit_japanese_html(cur)
    ok = len(issues) == 0
    return cur, {"ok": ok, "passes": passes, "issues": issues}


if __name__ == "__main__":
    sample = "<p>僕が游んだり、简单地言うと最初の着金 когда 届いた**超重要**ポイントです。</p>"
    cleaned, rep = polish_yomiyasu_nihongo(sample, call_llm_fn=None, use_llm=False)
    print("cleaned:", cleaned)
    print("report:", rep)
    assert rep["ok"] and not rep["issues"], rep
    print("SELF-TEST OK")
