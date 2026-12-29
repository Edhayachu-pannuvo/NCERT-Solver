import re
from typing import List, Dict, Any, Optional


def _clean_sentence(s: str) -> str:
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"^(•\s*|\d+\.\s*)", "", s)
    return s


def _extract_visual_card(page_text: str) -> Optional[Dict[str, str]]:
    """
    Finds a clean equation, formula, or key rule on the page to render
    as the dark #1B1F3B 'WATCH IT HAPPEN / KEY IDEA' card on the textbook page.
    """
    for line in page_text.splitlines():
        ln = line.strip()
        if 8 < len(ln) < 90:
            # Chemical or word equation with arrow
            if "→" in ln or "->" in ln:
                parts = re.split(r"→|->", ln, maxsplit=1)
                if len(parts) == 2 and parts[0].strip() and parts[1].strip():
                    return {
                        "badge": "WATCH IT HAPPEN",
                        "left": parts[0].strip(),
                        "arrow": "→",
                        "right": parts[1].strip(),
                    }
            # Clean math/physics formula like R = V/I or V = IR
            if re.match(r"^[A-Za-z0-9\s\(\)]+\s*=\s*[A-Za-z0-9\s/\*\+\-\(\)\.]+$", ln) and len(ln) < 55:
                parts = ln.split("=", 1)
                return {
                    "badge": "KEY FORMULA",
                    "left": parts[0].strip(),
                    "arrow": "=",
                    "right": parts[1].strip(),
                }
    return None


def build_lesson_tour_steps(pages: List[Dict[str, Any]], subject: str, title: str) -> List[Dict[str, Any]]:
    """
    Converts cleaned NCERT chapter pages into structured, teacher-narrated lesson steps.
    """
    steps: List[Dict[str, Any]] = []
    seen_pages = set()

    for p in pages:
        page_num = p.get("page_number", 1)
        content = (p.get("content") or "").strip()
        if len(content) < 120:
            continue

        paragraphs = [para.strip() for para in content.split("\n\n") if para.strip()]
        # Find a clean section heading if present
        section_heading = None
        for para in paragraphs:
            if re.match(r"^\d+\.\d+(\.\d+)?\s+[A-Za-z]", para) and len(para) < 80:
                section_heading = para
                break

        # Pick clean explanatory sentences (avoid Figure/Activity boilerplate)
        body_paras = [
            para for para in paragraphs
            if not re.match(r"^(CHAPTER|Figure\s+\d+|Activity\s+\d+|Table\s+\d+|•)", para, re.IGNORECASE)
            and len(para) > 60
        ]
        if not body_paras:
            body_paras = [para for para in paragraphs if len(para) > 50]
        if not body_paras:
            continue

        raw_block = " ".join(body_paras[:2])
        sentences = [
            _clean_sentence(s)
            for s in re.split(r"(?<=[.!?])\s+", raw_block)
            if 35 <= len(_clean_sentence(s)) <= 220
            and not re.search(r"(Figure\s+\d|Activity\s+\d|page\s+\d)", s, re.IGNORECASE)
        ]
        if not sentences:
            continue

        core_sentence = sentences[0]
        second_sentence = sentences[1] if len(sentences) > 1 else ""

        step_title = section_heading or (
            f"Introduction to {subject}" if page_num == 1 else f"Key Concepts · Page {page_num}"
        )

        # Build natural teacher-spoken narration
        if page_num == 1:
            say = (
                f"Welcome to this {subject} lesson! Let's start on page {page_num}: "
                f"{core_sentence} "
                f"{second_sentence if second_sentence else 'Read the highlighted line on the left carefully before we move on.'}"
            ).strip()
        else:
            say = (
                f"Look at the highlighted line on page {page_num}: {core_sentence} "
                f"{second_sentence if second_sentence else 'Notice how this builds directly on what we just saw.'}"
            ).strip()

        learn_bullets = [s[:110] + ("..." if len(s) > 110 else "") for s in sentences[:3]]
        if len(learn_bullets) < 2:
            learn_bullets.append(f"Key takeaways from {subject} page {page_num}")

        visual_card = _extract_visual_card(content)

        steps.append({
            "page_number": page_num,
            "title": step_title,
            "say": say[:340],
            "highlight": core_sentence,
            "learn": learn_bullets,
            "visual_card": visual_card,
        })
        seen_pages.add(page_num)

        if len(steps) >= 5:
            break

    if not steps:
        steps.append({
            "page_number": 1,
            "title": f"{subject} Chapter Overview",
            "say": "Let's read through this NCERT chapter together! Tap any question in Ask if you want a deeper explanation.",
            "highlight": "",
            "learn": [f"Core ideas in {subject}", "Textbook examples and definitions", "Quick check at the end"],
            "visual_card": None,
        })

    return steps
