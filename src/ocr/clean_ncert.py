import re


RUNNING_HEADERS = {
    "science",
    "mathematics",
    "contemporary india",
    "understanding economic development",
    "democratic politics",
    "first flight",
    "footprints without feet",
    "india and the contemporary world",
    "kshitij",
    "kritika",
    "sparsh",
    "sanchayan",
}


def clean_ncert_page_text(raw_text: str) -> str:
    """
    Cleans raw PyMuPDF text extracted from official NCERT PDFs:
    - Removes Reprint watermarks & bare page numbers / running headers
    - Deduplicates vector-stroke repeated headings (e.g. 'Activity 1.2' x5)
    - Converts Wingdings bullet 'n' lines into proper '• ' bullets
    - Merges single-letter drop-caps (e.g. 'C\\nonsider' -> 'Consider')
    - Rejoins broken mid-sentence line wraps into clean paragraphs
    """
    if not raw_text:
        return ""

    # Remove Reprint watermarks
    text = re.sub(r"Reprint\s+20\d{2}-\d{2}", "", raw_text, flags=re.IGNORECASE)

    raw_lines = [ln.strip() for ln in text.splitlines()]

    # Deduplicate consecutive identical or prefix-truncated lines (NCERT stroke-bold effect)
    deduped: list[str] = []
    for ln in raw_lines:
        if not ln:
            if deduped and deduped[-1] != "":
                deduped.append("")
            continue
        if deduped:
            prev = deduped[-1]
            if prev == ln:
                continue
            # Handle partial stroke repeats like "11.4 OHM’S LA" before "11.4 OHM’S LAW"
            if len(ln) >= 6 and len(prev) >= 6 and (ln.startswith(prev) or prev.startswith(ln)):
                if len(ln) > len(prev):
                    deduped[-1] = ln
                continue
        deduped.append(ln)

    # Filter out bare page numbers & running subject headers at top/bottom
    filtered: list[str] = []
    for i, ln in enumerate(deduped):
        low = ln.lower().strip()
        if i < 4 and (low in RUNNING_HEADERS or re.fullmatch(r"\d{1,3}", low)):
            continue
        if re.fullmatch(r"\d{1,3}", low) and (i == len(deduped) - 1 or i == 0):
            continue
        filtered.append(ln)

    # Merge drop-caps: single uppercase letter on its own line followed by lowercase word
    merged_dropcaps: list[str] = []
    i = 0
    while i < len(filtered):
        cur = filtered[i]
        if (
            len(cur) == 1
            and cur.isalpha()
            and cur.isupper()
            and i + 1 < len(filtered)
            and filtered[i + 1]
            and filtered[i + 1][0].islower()
        ):
            merged_dropcaps.append(cur + filtered[i + 1])
            i += 2
            continue
        merged_dropcaps.append(cur)
        i += 1

    # Convert standalone 'n' Wingdings bullet markers into '• ' prefixed lines
    bullet_fixed: list[str] = []
    i = 0
    while i < len(merged_dropcaps):
        cur = merged_dropcaps[i]
        if cur in {"n", "", "•"} and i + 1 < len(merged_dropcaps) and merged_dropcaps[i + 1]:
            bullet_fixed.append("• " + merged_dropcaps[i + 1])
            i += 2
            continue
        bullet_fixed.append(cur)
        i += 1

    # Rejoin broken mid-sentence line wraps into clean paragraphs
    paragraphs: list[str] = []
    buf = ""

    def flush():
        nonlocal buf
        if buf.strip():
            paragraphs.append(buf.strip())
        buf = ""

    for ln in bullet_fixed:
        if not ln:
            flush()
            continue

        is_heading = bool(
            re.match(r"^(\d+\.\d+(\.\d+)?\s+[A-Z]|CHAPTER\s+\d+|Activity\s+\d+\.\d+|Figure\s+\d+\.\d+|Example\s+\d+\.\d+)", ln)
        )
        is_bullet = ln.startswith("• ")

        if is_heading or is_bullet:
            flush()
            buf = ln
            if is_heading:
                flush()
            continue

        if not buf:
            buf = ln
        else:
            # Join if previous buffer didn't end with sentence punctuation
            if buf[-1] not in ".!?:;”\"":
                if buf.endswith("-"):
                    buf = buf[:-1] + ln
                else:
                    buf += " " + ln
            else:
                flush()
                buf = ln

    flush()
    return "\n\n".join(paragraphs)
