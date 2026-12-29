"""
Automatic Official NCERT Video Discovery & Syllabus Linker.

Sources (zero API key required, plus optional YouTube Data API v3):
1. Official NCERT YouTube RSS feed (new uploads/streams immediately)
   https://www.youtube.com/feeds/videos.xml?channel_id=UCT0s92hGjqLX6p7qY9BBrSA
2. Official NCERT YouTube playlists + playlist RSS feeds
   https://www.youtube.com/channel/UCT0s92hGjqLX6p7qY9BBrSA/playlists
3. Official NCERT YouTube channel search (back-catalog + live chapters)
   https://www.youtube.com/channel/UCT0s92hGjqLX6p7qY9BBrSA/search?query=...
4. Optional YOUTUBE_API_KEY (YouTube Data API v3 scoped to NCERT OFFICIAL channel)

Matches videos strictly to (grade, subject, chapter_number, chapter_title)
supporting both Arabic (5-12) and Roman (V-XII) numerals, arbitrary future
NCERT subjects, and automatic Hindi/Urdu/ISL/English language tagging.
"""

import argparse
import json
import os
import re
import threading
import time
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

NCERT_CHANNEL_ID = "UCT0s92hGjqLX6p7qY9BBrSA"
NCERT_CHANNEL_URL = f"https://www.youtube.com/channel/{NCERT_CHANNEL_ID}"
YOUTUBE_RSS_CHANNEL_URL = f"https://www.youtube.com/feeds/videos.xml?channel_id={NCERT_CHANNEL_ID}"
YOUTUBE_RSS_PLAYLIST_URL = "https://www.youtube.com/feeds/videos.xml?playlist_id={playlist_id}"
YOUTUBE_PLAYLISTS_URL = f"{NCERT_CHANNEL_URL}/playlists"
YOUTUBE_SEARCH_URL = f"{NCERT_CHANNEL_URL}/search?query={{query}}"

VIDEO_CATALOG_PATH = "data/video_catalog.json"
PROCESSED_DIR = "data/processed"

_CATALOG_LOCK = threading.RLock()

ROMAN_TO_GRADE = {
    "V": "5",
    "VI": "6",
    "VII": "7",
    "VIII": "8",
    "IX": "9",
    "X": "10",
    "XI": "11",
    "XII": "12",
    "IV": "4",
    "III": "3",
    "II": "2",
    "I": "1",
}

ROMAN_NUM_MAP = {
    "I": 1,
    "II": 2,
    "III": 3,
    "IV": 4,
    "V": 5,
    "VI": 6,
    "VII": 7,
    "VIII": 8,
    "IX": 9,
    "X": 10,
}

# Known non-chapter NCERT PDF suffixes (prelims, answers, appendices, glossary, etc.)
NON_CHAPTER_SUFFIXES = {"ps", "an", "bm", "cc", "lp", "pr", "ax", "a1", "a2", "gl", "rf", "in", "sk", "er"}

# Seed titles for Class 10 books (for crisp display/matching when PDF cover pages use stylized fonts).
# Any book/class NOT listed here automatically extracts its title from processed PDF text.
KNOWN_CHAPTER_TITLES: Dict[str, str] = {
    "jesc101": "Chemical Reactions and Equations",
    "jesc102": "Acids, Bases and Salts",
    "jesc103": "Metals and Non-metals",
    "jesc104": "Carbon and its Compounds",
    "jesc105": "Life Processes",
    "jesc106": "Control and Coordination",
    "jesc107": "How do Organisms Reproduce",
    "jesc108": "Heredity",
    "jesc109": "Light Reflection and Refraction",
    "jesc110": "The Human Eye and the Colourful World",
    "jesc111": "Electricity",
    "jesc112": "Magnetic Effects of Electric Current",
    "jesc113": "Our Environment",
    "jemh101": "Real Numbers",
    "jemh102": "Polynomials",
    "jemh103": "Pair of Linear Equations in Two Variables",
    "jemh104": "Quadratic Equations",
    "jemh105": "Arithmetic Progressions",
    "jemh106": "Triangles",
    "jemh107": "Coordinate Geometry",
    "jemh108": "Introduction to Trigonometry",
    "jemh109": "Some Applications of Trigonometry",
    "jemh110": "Circles",
    "jemh111": "Areas Related to Circles",
    "jemh112": "Surface Areas and Volumes",
    "jemh113": "Statistics",
    "jemh114": "Probability",
    "jess101": "Resources and Development",
    "jess102": "Forest and Wildlife Resources",
    "jess103": "Water Resources",
    "jess104": "Agriculture",
    "jess105": "Minerals and Energy Resources",
    "jess106": "Manufacturing Industries",
    "jess107": "Lifelines of National Economy",
    "jess201": "Development",
    "jess202": "Sectors of the Indian Economy",
    "jess203": "Money and Credit",
    "jess204": "Globalisation and the Indian Economy",
    "jess205": "Consumer Rights",
    "jess301": "The Rise of Nationalism in Europe",
    "jess302": "Nationalism in India",
    "jess303": "The Making of a Global World",
    "jess304": "The Age of Industrialisation",
    "jess305": "Print Culture and the Modern World",
    "jess401": "Power-sharing",
    "jess402": "Federalism",
    "jess403": "Gender, Religion and Caste",
    "jess404": "Political Parties",
    "jess405": "Outcomes of Democracy",
    "jeff101": "A Letter to God",
    "jeff102": "Nelson Mandela Long Walk to Freedom",
    "jeff103": "Two Stories about Flying",
    "jeff104": "From the Diary of Anne Frank",
    "jeff105": "Glimpses of India",
    "jeff106": "Mijbil the Otter",
    "jeff107": "Madam Rides the Bus",
    "jeff108": "The Sermon at Benares",
    "jeff109": "The Proposal",
}

SUBJECT_SYNONYMS: Dict[str, List[str]] = {
    "science": ["science", "vigyan", "curiosity", "jigyasa", "anveshan", "biology", "chemistry", "physics"],
    "maths": ["maths", "mathematics", "math", "ganit", "ganita", "prakash"],
    "mathematics": ["maths", "mathematics", "math", "ganit", "ganita", "prakash"],
    "physics": ["physics", "bhautiki", "science"],
    "chemistry": ["chemistry", "rasayan", "science"],
    "biology": ["biology", "jeev", "science"],
    "geography": ["geography", "social science", "contemporary india", "exploring society", "bhugol"],
    "economics": ["economics", "economic", "social science", "understanding economic"],
    "history": ["history", "social science", "india and the contemporary world", "our pasts", "itihas"],
    "politics": ["politics", "political science", "democratic politics", "civics", "social science"],
    "political science": ["political science", "politics", "democratic politics", "civics", "social science"],
    "social science": ["social science", "society", "history", "geography", "civics", "economics"],
    "english": ["english", "first flight", "footprints", "beehive", "hornbill", "flamingo", "poorvi", "kaveri", "honeycomb", "honeydew", "marigold"],
    "hindi": ["hindi", "sparsh", "kshitij", "vasant", "malhar", "ganga", "rimjhim", "sanchayan"],
    "sanskrit": ["sanskrit", "shemushi", "ruchira", "sharada"],
    "evs": ["evs", "environmental studies", "looking around", "world around us"],
    "accountancy": ["accountancy", "accounting", "financial accounting"],
    "business studies": ["business studies", "business"],
    "computer science": ["computer science", "informatics", "python", "cs"],
}

STOP_WORDS = {
    "the", "and", "for", "with", "from", "into", "about", "that", "this", "what", "how", "why",
    "ncert", "chapter", "lesson", "unit", "class", "grade", "subject", "part", "live", "session",
    "interaction", "discussion", "introduction", "some", "textbook", "book", "topic", "explain",
    "two", "one", "new", "their", "your", "our", "are", "was", "were", "has", "have",
}

NOISE_TITLE_PATTERNS = [
    r"\bonline training\b",
    r"\bwebinar\b",
    r"\bworkshop\b",
    r"\bnishtha\b",
    r"\borientation\b",
    r"\bcounsel+ing\b",
    r"\bsahyog\b",
    r"\byoga\b",
    r"\bdiksha\b",
    r"\bpariksha pe charcha\b",
    r"\bcapacity building\b",
    r"\bfoundation day\b",
    r"\bdown syndrome\b",
    r"\bdyslexia\b",
    r"\bsickle cell\b",
    r"\bdeafblindness\b",
    r"\binvisible disabilities\b",
    r"\baudio\s*book\s*for\s*teachers\b",
    r"\bteacher\s*training\b",
    r"\bnep\s*2020\b",
    r"\bict\s*tools\b",
    r"\bcyber\s*safety\b",
    r"\bpolicy to practice\b",
]
_NOISE_RE = re.compile("|".join(NOISE_TITLE_PATTERNS), re.IGNORECASE)

_ATOM_NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "m": "http://search.yahoo.com/mrss/",
}


def _http_get(url: str, timeout: int = 12) -> str:
    req = Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    with urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def _extract_yt_initial_data(html: str) -> Optional[Dict[str, Any]]:
    m = re.search(r"var ytInitialData = ({.*?});</script>", html, re.DOTALL)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except Exception:
        return None


def _normalize_text(text: str) -> str:
    return re.sub(r"[^a-z0-9\s]", " ", (text or "").lower())


def _tokenize_keywords(text: str) -> List[str]:
    tokens = []
    for t in _normalize_text(text).split():
        if len(t) >= 3 and t not in STOP_WORDS and not t.isdigit():
            tokens.append(t)
    return tokens


def parse_grades_from_text(text: str) -> List[str]:
    """
    Extracts explicit grade numbers (1-12) from NCERT video titles, supporting
    Arabic ('Class 10', 'Grade: 10', '10th') and Roman ('Class: X', 'Grade: IX').
    """
    grades = set()
    t = re.sub(r"[_\xa0]+", " ", text or "")

    # Patterns like "Class: X", "Class:: 10", "(Grade: X)", "Std IX", "Class-VI"
    for m in re.finditer(r"(?:class|grade|std|standard|कक्षा)\s*[:\-–—\s]*?(1[0-2]|[1-9]|xii|xi|x|ix|viii|vii|vi|v|iv|iii|ii|i)\b", t, re.IGNORECASE):
        val = m.group(1).upper()
        if val.isdigit():
            grades.add(val)
        elif val in ROMAN_TO_GRADE:
            grades.add(ROMAN_TO_GRADE[val])

    # Patterns like "10th Science" or "12th Physics"
    for m in re.finditer(r"\b(1[0-2]|[5-9])(?:th|st|nd|rd)\b", t, re.IGNORECASE):
        grades.add(m.group(1))

    return sorted(grades, key=lambda x: int(x))


def parse_chapter_numbers_from_text(text: str) -> List[int]:
    nums = set()
    t = re.sub(r"[_\xa0]+", " ", text or "")
    for m in re.finditer(r"(?:chapter|chap|ch|lesson|unit|अध्याय)\s*[:.\-–—\s]*?0?(\d{1,2}|iv|ix|viii|vii|vi|v|iii|ii|i)\b", t, re.IGNORECASE):
        val = m.group(1).upper()
        if val.isdigit():
            n = int(val)
            if 1 <= n <= 25:
                nums.add(n)
        elif val in ROMAN_NUM_MAP:
            nums.add(ROMAN_NUM_MAP[val])
    return sorted(nums)


def parse_part_number(text: str) -> Optional[int]:
    t = re.sub(r"[_\s\xa0]+", " ", text or "").strip()
    m = re.search(r"\bpart\s*[:.\-–—\s]*?(10|[1-9]|viii|vii|vi|v|iv|iii|ii|i)\b", t, re.IGNORECASE)
    if not m:
        m = re.search(r"\s[-–—]\s*(viii|vii|vi|v|iv|iii|ii|i|[1-9])(?:\s+(?:subject|class|grade|live|by|democratic)\b|\s*$)", t, re.IGNORECASE)
    if not m:
        return None
    val = m.group(1).upper()
    if val.isdigit():
        return int(val)
    return ROMAN_NUM_MAP.get(val)


def detect_language(text: str) -> str:
    t = text or ""
    tl = t.lower()
    if re.search(r"\bisl\b|sign language", tl):
        return "isl"
    if re.search(r"[\u0600-\u06ff]", t) or re.search(r"\burdu\b", tl):
        return "ur"
    if re.search(r"[\u0900-\u097f]", t) or re.search(r"\bhindi\b|\bvigyan\b|\bganit\b|\bअध्याय\b", tl):
        return "hi"
    if re.search(r"\bsanskrit\b|\bshemushi\b|\bsharada\b", tl):
        return "sa"
    return "en"


def _infer_subject_from_code(filename: str, fallback: str) -> str:
    base = (filename or "").lower()
    if "jess1" in base or fallback == "Social1":
        return "Geography"
    if "jess2" in base or "Social-Economics" in fallback:
        return "Economics"
    if "jess4" in base or "Social-Politics" in fallback:
        return "Politics"
    if "jess3" in base:
        return "History"
    return fallback or "General"


def _extract_title_from_pages(pages: List[Dict[str, Any]], chapter_number: Optional[int]) -> Optional[str]:
    if not pages:
        return None
    sample_text = "\n".join((p.get("content") or "")[:1200] for p in pages[:2])

    # Explicit "CHAPTER 2: SECTORS OF THE INDIAN ECONOMY"
    m = re.search(r"CHAPTER\s*(?:\d+|[IVX]+)\s*[:.\-]\s*([A-Z][A-Za-z0-9 ,'\-&]{3,64})", sample_text)
    if m:
        title = re.sub(r"\s+", " ", m.group(1)).strip(" :-.")
        # Avoid capturing following sentence
        title = re.split(r"\s+(?:Overview|An |In |This |With |You |We |The purpose)", title)[0].strip()
        if 3 <= len(title) <= 60:
            return title.title() if title.isupper() else title

    # First clean heading-like line on page 1
    first_page = (pages[0].get("content") or "")
    for raw_line in first_page.splitlines()[:10]:
        line = re.sub(r"\s+", " ", raw_line).strip()
        if not line or len(line) < 4 or len(line) > 58:
            continue
        if re.match(r"^(notes for|before you read|reprint|chapter|activity|fig\.|contents|section|overview|events and processes)", line, re.I):
            continue
        if re.match(r"^[A-Za-z][A-Za-z0-9 '\-&,]+$", line):
            return line.title() if line.isupper() else line
    return None


def resolve_chapter_meta(
    chapter_id: str,
    filename: str = "",
    subject: str = "",
    grade: str = "10",
    pages: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Resolves structured metadata for any NCERT chapter (Classes 5-12, any subject).
    """
    clean_file = (filename or os.path.basename(chapter_id).replace(".json", "")).strip()
    stem = re.sub(r"\.pdf$", "", clean_file, flags=re.IGNORECASE).lower()
    resolved_subject = _infer_subject_from_code(clean_file, subject)

    suffix_match = re.match(r"^([a-z]{4}\d)(\d{2}|[a-z]{2}|a\d)$", stem)
    book_code = suffix_match.group(1) if suffix_match else stem
    suffix = suffix_match.group(2) if suffix_match else ""

    is_chapter = True
    chapter_number: Optional[int] = None
    if suffix in NON_CHAPTER_SUFFIXES or re.match(r"^a\d$", suffix):
        is_chapter = False
    elif suffix.isdigit():
        chapter_number = int(suffix)
    elif pages is not None and len(pages) <= 3:
        is_chapter = False

    chapter_title = KNOWN_CHAPTER_TITLES.get(stem)
    if not chapter_title and pages and is_chapter:
        chapter_title = _extract_title_from_pages(pages, chapter_number)
    if not chapter_title:
        chapter_title = f"Chapter {chapter_number}" if chapter_number else stem.upper()

    search_terms = f"Class {grade} {resolved_subject}"
    if chapter_title and not chapter_title.lower().startswith("chapter "):
        search_terms = f"Class {grade} {chapter_title}"
    elif chapter_number:
        search_terms = f"Class {grade} {resolved_subject} Chapter {chapter_number}"

    return {
        "chapter_id": os.path.basename(chapter_id),
        "filename": clean_file,
        "book_code": book_code,
        "stem": stem,
        "grade": str(grade),
        "subject": resolved_subject,
        "chapter_number": chapter_number,
        "chapter_title": chapter_title,
        "is_chapter": is_chapter,
        "search_query": search_terms,
        "search_url": YOUTUBE_SEARCH_URL.format(query=urllib.parse.quote_plus(search_terms)),
    }


def _subject_matches(text_lower: str, subject: str) -> bool:
    subj_key = (subject or "").strip().lower()
    candidates = SUBJECT_SYNONYMS.get(subj_key, [subj_key] if subj_key else [])
    for c in candidates:
        if c and re.search(rf"\b{re.escape(c)}\b", text_lower):
            return True
    return False


def score_video_match(video: Dict[str, Any], meta: Dict[str, Any]) -> Tuple[int, List[str]]:
    """
    Strictly scores how well an official NCERT video matches a syllabus chapter.
    Returns (score, match_reasons). Videos below MIN_MATCH_SCORE are rejected.
    """
    title = video.get("title") or ""
    if not title or _NOISE_RE.search(title):
        return -100, ["noise_filtered"]

    title_lower = title.lower()
    title_norm = _normalize_text(title)
    reasons: List[str] = []
    score = 0

    target_grade = str(meta.get("grade", ""))
    target_ch = meta.get("chapter_number")
    target_subject = meta.get("subject", "")
    target_title = meta.get("chapter_title", "")

    # 1. Grade verification (hard gate against cross-class pollution)
    found_grades = parse_grades_from_text(title)
    if found_grades:
        if target_grade in found_grades:
            score += 30
            reasons.append("exact_grade")
        else:
            # Explicitly belongs to another class (e.g. Class IX video for Class 10)
            return -50, [f"wrong_grade:{','.join(found_grades)}"]

    # 2. Chapter number verification
    found_chs = parse_chapter_numbers_from_text(title)
    if target_ch is not None and found_chs:
        if target_ch in found_chs:
            score += 25
            reasons.append("exact_chapter")
        else:
            # Explicitly another chapter (unless title strongly matches, still penalize hard)
            score -= 40
            reasons.append(f"wrong_chapter:{','.join(map(str, found_chs))}")

    # 3. Subject matching & cross-discipline conflict check
    if _subject_matches(title_lower, target_subject):
        score += 15
        reasons.append("subject_match")

    social_subdisciplines = {
        "geography": ["geography", "contemporary india", "resources and development"],
        "economics": ["economics", "understanding economic"],
        "history": ["history", "our pasts"],
        "politics": ["politics", "political science", "democratic politics", "civics"],
    }
    target_subj_low = target_subject.lower()
    if target_subj_low in social_subdisciplines:
        for other_subj, cues in social_subdisciplines.items():
            if other_subj != target_subj_low and any(re.search(rf"\b{re.escape(c)}\b", title_lower) for c in cues):
                return -45, [f"conflicting_discipline:{other_subj}"]

    # 4. Chapter title keyword overlap (handles glued words like 'toTrigonometry')
    kw = _tokenize_keywords(target_title)
    matched_kw = []
    for word in kw:
        if word in title_norm.split() or (len(word) >= 5 and word in title_lower):
            matched_kw.append(word)

    has_real_title = bool(kw) and not (target_title or "").lower().startswith("chapter ")
    if kw:
        ratio = len(matched_kw) / len(kw)
        if matched_kw:
            score += int(round(35 * ratio)) + min(10, len(matched_kw) * 4)
            reasons.append(f"title_overlap:{','.join(matched_kw[:4])}")
        elif has_real_title:
            # Never match a chapter with a real title purely on chapter number
            # (prevents Geography Ch 3 "Water Resources" leaking into Politics Ch 3).
            return -20, reasons + ["no_title_keyword_match"]

    # 5. Language preference (English-medium textbooks prefer English/ISL first)
    lang = video.get("language") or detect_language(title)
    if target_subj_low == "hindi":
        if lang == "hi":
            score += 12
            reasons.append("lang_match:hi")
    elif target_subj_low == "sanskrit":
        if lang == "sa" or lang == "hi":
            score += 12
    else:
        if lang == "en":
            score += 8
        elif lang == "isl":
            score += 2
            reasons.append("isl_accessible")
        elif lang in ("hi", "ur"):
            score -= 10
            reasons.append(f"non_en_lang:{lang}")

    # 6. Bonus for official textbook/live lesson cues
    if re.search(r"\bncert\b|\btextbook\b|\bpmevidya\b|\blive\b|\bexperiment\b", title_lower):
        score += 5

    # Reject if we didn't get meaningful chapter/title evidence
    has_topic_evidence = bool(matched_kw) or ("exact_chapter" in reasons and "exact_grade" in reasons and "subject_match" in reasons and not has_real_title)
    if not has_topic_evidence:
        return min(score, 10), reasons + ["weak_topic_evidence"]

    return score, reasons


MIN_MATCH_SCORE = 38


def _format_video_entry(raw: Dict[str, Any], source: str, score: int = 0, reasons: Optional[List[str]] = None) -> Dict[str, Any]:
    vid = raw["video_id"]
    title = re.sub(r"\s+", " ", (raw.get("title") or "").replace("\xa0", " ")).strip()
    lang = raw.get("language") or detect_language(title)
    return {
        "video_id": vid,
        "title": title,
        "url": f"https://www.youtube.com/watch?v={vid}",
        "embed_url": f"https://www.youtube-nocookie.com/embed/{vid}",
        "thumbnail_url": raw.get("thumbnail_url") or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
        "duration": raw.get("duration", ""),
        "published": raw.get("published", ""),
        "language": lang,
        "part": parse_part_number(title),
        "is_live": bool(re.search(r"\blive\b|\bstreamed\b", f"{title} {raw.get('published', '')}", re.I)),
        "score": score,
        "source": source,
        "match_reasons": reasons or [],
    }


def fetch_rss_feed(rss_url: str, source_tag: str = "ncert_rss") -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    try:
        xml_text = _http_get(rss_url, timeout=12)
        root = ET.fromstring(xml_text)
        for entry in root.findall("a:entry", _ATOM_NS):
            vid_el = entry.find("yt:videoId", _ATOM_NS)
            title_el = entry.find("a:title", _ATOM_NS)
            pub_el = entry.find("a:published", _ATOM_NS)
            if vid_el is None or not vid_el.text:
                continue
            vid = vid_el.text.strip()
            title = (title_el.text or "").strip() if title_el is not None else ""
            pub = (pub_el.text or "")[:10] if pub_el is not None else ""
            items.append({
                "video_id": vid,
                "title": title,
                "published": pub,
                "duration": "",
                "source": source_tag,
                "language": detect_language(title),
            })
    except (HTTPError, URLError, ET.ParseError, Exception) as e:
        print(f"[video_sync] RSS fetch skipped ({rss_url}): {e}")
    return items


def discover_channel_playlists() -> List[Dict[str, Any]]:
    """
    Discovers official playlists directly from NCERT OFFICIAL YouTube channel page.
    """
    playlists: List[Dict[str, Any]] = []
    seen = set()
    try:
        html = _http_get(YOUTUBE_PLAYLISTS_URL, timeout=15)
        data = _extract_yt_initial_data(html)
        if not data:
            return playlists

        def walk(obj: Any):
            if isinstance(obj, dict):
                if "lockupViewModel" in obj:
                    lv = obj["lockupViewModel"]
                    pid = lv.get("contentId", "")
                    meta = lv.get("metadata", {}).get("lockupMetadataViewModel", {})
                    title = meta.get("title", {}).get("content", "")
                    if pid and title and pid.startswith("PL") and pid not in seen:
                        seen.add(pid)
                        playlists.append({
                            "playlist_id": pid,
                            "title": title,
                            "url": f"https://www.youtube.com/playlist?list={pid}",
                            "rss_url": YOUTUBE_RSS_PLAYLIST_URL.format(playlist_id=pid),
                            "grades": parse_grades_from_text(title),
                            "language": detect_language(title),
                        })
                elif "gridPlaylistRenderer" in obj:
                    gp = obj["gridPlaylistRenderer"]
                    pid = gp.get("playlistId", "")
                    t = gp.get("title", {})
                    title = t.get("simpleText") or "".join(r.get("text", "") for r in t.get("runs", []))
                    if pid and title and pid.startswith("PL") and pid not in seen:
                        seen.add(pid)
                        playlists.append({
                            "playlist_id": pid,
                            "title": title,
                            "url": f"https://www.youtube.com/playlist?list={pid}",
                            "rss_url": YOUTUBE_RSS_PLAYLIST_URL.format(playlist_id=pid),
                            "grades": parse_grades_from_text(title),
                            "language": detect_language(title),
                        })
                for v in obj.values():
                    walk(v)
            elif isinstance(obj, list):
                for it in obj:
                    walk(it)

        walk(data)
    except Exception as e:
        print(f"[video_sync] Playlist discovery skipped: {e}")
    return playlists


def search_ncert_channel(query: str) -> List[Dict[str, Any]]:
    """
    Searches strictly within NCERT OFFICIAL YouTube channel.
    Uses YOUTUBE_API_KEY if configured, otherwise parses public YouTube channel search JSON.
    """
    api_key = os.getenv("YOUTUBE_API_KEY")
    if api_key:
        try:
            params = urllib.parse.urlencode({
                "part": "snippet",
                "channelId": NCERT_CHANNEL_ID,
                "q": query,
                "type": "video",
                "maxResults": 15,
                "key": api_key,
            })
            raw = _http_get(f"https://www.googleapis.com/youtube/v3/search?{params}", timeout=12)
            payload = json.loads(raw)
            out = []
            for item in payload.get("items", []):
                vid = item.get("id", {}).get("videoId")
                sn = item.get("snippet", {})
                if not vid:
                    continue
                out.append({
                    "video_id": vid,
                    "title": sn.get("title", ""),
                    "published": (sn.get("publishedAt") or "")[:10],
                    "duration": "",
                    "thumbnail_url": sn.get("thumbnails", {}).get("high", {}).get("url") or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
                    "source": "youtube_data_api_v3",
                    "language": detect_language(sn.get("title", "")),
                })
            if out:
                return out
        except Exception as e:
            print(f"[video_sync] YouTube Data API search fallback ({e})")

    url = YOUTUBE_SEARCH_URL.format(query=urllib.parse.quote_plus(query))
    videos: List[Dict[str, Any]] = []
    seen = set()
    try:
        html = _http_get(url, timeout=15)
        data = _extract_yt_initial_data(html)
        if not data:
            return videos

        def walk(obj: Any):
            if isinstance(obj, dict):
                if "videoRenderer" in obj:
                    vr = obj["videoRenderer"]
                    vid = vr.get("videoId", "")
                    if vid and vid not in seen:
                        t = vr.get("title", {})
                        title = t.get("simpleText") or "".join(r.get("text", "") for r in t.get("runs", []))
                        dur = vr.get("lengthText", {}).get("simpleText", "")
                        pub = vr.get("publishedTimeText", {}).get("simpleText", "")
                        if title:
                            seen.add(vid)
                            videos.append({
                                "video_id": vid,
                                "title": title,
                                "duration": dur,
                                "published": pub,
                                "source": "ncert_official_search",
                                "language": detect_language(title),
                            })
                for v in obj.values():
                    walk(v)
            elif isinstance(obj, list):
                for it in obj:
                    walk(it)

        walk(data)
    except Exception as e:
        print(f"[video_sync] Channel search skipped for '{query}': {e}")
    return videos


class NCERTVideoSyncEngine:
    def __init__(self, catalog_path: str = VIDEO_CATALOG_PATH, processed_dir: str = PROCESSED_DIR):
        self.catalog_path = catalog_path
        self.processed_dir = processed_dir
        self.catalog = self._load_catalog()

    def _empty_catalog(self) -> Dict[str, Any]:
        return {
            "channel_id": NCERT_CHANNEL_ID,
            "channel_url": NCERT_CHANNEL_URL,
            "last_sync": None,
            "rss_count": 0,
            "playlists": [],
            "chapters": {},
        }

    def _load_catalog(self) -> Dict[str, Any]:
        with _CATALOG_LOCK:
            if os.path.exists(self.catalog_path):
                try:
                    with open(self.catalog_path, "r", encoding="utf-8") as f:
                        data = json.load(f)
                        if isinstance(data, dict) and "chapters" in data:
                            return data
                except Exception:
                    pass
            return self._empty_catalog()

    def _save_catalog(self):
        with _CATALOG_LOCK:
            os.makedirs(os.path.dirname(self.catalog_path) or ".", exist_ok=True)
            tmp_path = f"{self.catalog_path}.tmp"
            with open(tmp_path, "w", encoding="utf-8") as f:
                json.dump(self.catalog, f, indent=2, ensure_ascii=False)
            os.replace(tmp_path, self.catalog_path)

    def _list_processed_chapter_metas(self, classes: Optional[List[str]] = None) -> List[Dict[str, Any]]:
        if not os.path.exists(self.processed_dir):
            return []
        metas: List[Dict[str, Any]] = []
        allowed = {str(c) for c in classes} if classes else None
        for fname in sorted(os.listdir(self.processed_dir)):
            if not fname.endswith(".json"):
                continue
            fpath = os.path.join(self.processed_dir, fname)
            try:
                with open(fpath, "r", encoding="utf-8") as f:
                    data = json.load(f)
                m = data.get("metadata", {})
                grade = str(m.get("grade", "10"))
                if allowed and grade not in allowed:
                    continue
                meta = resolve_chapter_meta(
                    chapter_id=fname,
                    filename=m.get("filename", fname),
                    subject=m.get("subject", "General"),
                    grade=grade,
                    pages=data.get("pages", []),
                )
                metas.append(meta)
            except Exception as e:
                print(f"[video_sync] Skipping {fname}: {e}")
        return metas

    def _match_and_rank(
        self,
        candidates: List[Dict[str, Any]],
        meta: Dict[str, Any],
        max_videos: int = 6,
    ) -> List[Dict[str, Any]]:
        best_by_id: Dict[str, Dict[str, Any]] = {}
        for raw in candidates:
            vid = raw.get("video_id")
            if not vid:
                continue
            score, reasons = score_video_match(raw, meta)
            if score < MIN_MATCH_SCORE:
                continue
            formatted = _format_video_entry(raw, raw.get("source", "ncert_official"), score, reasons)
            prev = best_by_id.get(vid)
            if not prev or formatted["score"] > prev["score"]:
                best_by_id[vid] = formatted

        ranked = list(best_by_id.values())
        # Group top matches by score band, then Part number ascending so students watch Part 1 -> Part 2
        ranked.sort(
            key=lambda v: (
                -(v["score"] // 10),
                v["part"] if v["part"] is not None else 99,
                -v["score"],
                v["title"],
            )
        )
        return ranked[:max_videos]

    def sync_rss_and_playlists(self, classes: Optional[List[str]] = None) -> Dict[str, Any]:
        """
        Lightweight sync: reads NCERT OFFICIAL channel RSS + official playlists RSS,
        then links any newly uploaded videos to matching syllabus chapters automatically.
        """
        rss_videos = fetch_rss_feed(YOUTUBE_RSS_CHANNEL_URL, source_tag="ncert_channel_rss")
        playlists = discover_channel_playlists()

        # Pull RSS for playlists relevant to requested classes (cap to avoid hammering YouTube)
        allowed = {str(c) for c in classes} if classes else {str(i) for i in range(5, 13)}
        relevant_playlists = [
            pl for pl in playlists
            if not pl.get("grades") or any(g in allowed for g in pl["grades"])
        ]
        playlist_videos: List[Dict[str, Any]] = []
        for pl in relevant_playlists[:12]:
            p_items = fetch_rss_feed(pl["rss_url"], source_tag=f"ncert_playlist:{pl['playlist_id']}")
            playlist_videos.extend(p_items)

        all_new = rss_videos + playlist_videos
        metas = self._list_processed_chapter_metas(list(allowed) if classes else None)

        linked_updates = 0
        now_iso = datetime.now(timezone.utc).isoformat()
        with _CATALOG_LOCK:
            if playlists:
                self.catalog["playlists"] = playlists
            self.catalog["rss_count"] = len(rss_videos)
            for meta in metas:
                if not meta["is_chapter"]:
                    continue
                cid = meta["chapter_id"]
                existing = self.catalog["chapters"].get(cid, {}).get("videos", [])
                merged = self._match_and_rank(existing + all_new, meta, max_videos=6)
                if merged != existing:
                    linked_updates += 1
                    self.catalog["chapters"][cid] = {
                        "chapter_id": cid,
                        "grade": meta["grade"],
                        "subject": meta["subject"],
                        "chapter_number": meta["chapter_number"],
                        "chapter_title": meta["chapter_title"],
                        "search_url": meta["search_url"],
                        "synced_at": now_iso,
                        "videos": merged,
                    }
            self.catalog["last_sync"] = now_iso
            self._save_catalog()

        return {
            "rss_videos_fetched": len(rss_videos),
            "playlists_discovered": len(playlists),
            "playlist_videos_fetched": len(playlist_videos),
            "chapters_updated_from_feed": linked_updates,
        }

    def sync_single_chapter(self, meta: Dict[str, Any], extra_pool: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        cid = meta["chapter_id"]
        if not meta["is_chapter"]:
            entry = {
                "chapter_id": cid,
                "grade": meta["grade"],
                "subject": meta["subject"],
                "chapter_number": meta["chapter_number"],
                "chapter_title": meta["chapter_title"],
                "search_url": meta["search_url"],
                "synced_at": now_iso,
                "videos": [],
            }
            with _CATALOG_LOCK:
                self.catalog["chapters"][cid] = entry
                self._save_catalog()
            return entry

        candidates: List[Dict[str, Any]] = []
        if extra_pool:
            candidates.extend(extra_pool)

        # Primary query based on class + chapter title
        queries = [meta["search_query"]]
        # Secondary fallback for Hindi/English literature or chapters with long subtitles
        if meta["chapter_number"] and meta["subject"].lower() not in ("hindi",):
            alt = f"Class {meta['grade']} {meta['subject']} Chapter {meta['chapter_number']}"
            if alt.lower() != meta["search_query"].lower():
                queries.append(alt)

        for q in queries[:2]:
            found = search_ncert_channel(q)
            candidates.extend(found)
            # If first query already returned strong matches, skip redundant search
            if len(self._match_and_rank(candidates, meta, max_videos=6)) >= 3:
                break

        with _CATALOG_LOCK:
            existing = self.catalog["chapters"].get(cid, {}).get("videos", [])
            ranked = self._match_and_rank(existing + candidates, meta, max_videos=6)
            entry = {
                "chapter_id": cid,
                "grade": meta["grade"],
                "subject": meta["subject"],
                "chapter_number": meta["chapter_number"],
                "chapter_title": meta["chapter_title"],
                "search_url": meta["search_url"],
                "synced_at": now_iso,
                "videos": ranked,
            }
            self.catalog["chapters"][cid] = entry
            self._save_catalog()
        return entry

    def sync_chapters(
        self,
        classes: List[str],
        force: bool = False,
        only_chapter: Optional[str] = None,
        delay_sec: float = 0.25,
    ) -> Dict[str, Any]:
        started = datetime.now(timezone.utc).isoformat()
        rss_stats = self.sync_rss_and_playlists(classes=classes)

        # Build reusable pool from RSS + relevant playlists
        pool: List[Dict[str, Any]] = fetch_rss_feed(YOUTUBE_RSS_CHANNEL_URL, source_tag="ncert_channel_rss")
        for pl in self.catalog.get("playlists", [])[:10]:
            if not pl.get("grades") or any(g in classes for g in pl["grades"]):
                pool.extend(fetch_rss_feed(pl["rss_url"], source_tag=f"ncert_playlist:{pl['playlist_id']}"))

        metas = self._list_processed_chapter_metas(classes)
        if only_chapter:
            key = only_chapter.lower()
            metas = [m for m in metas if key in m["chapter_id"].lower() or key in m["stem"].lower()]

        synced = 0
        with_videos = 0
        skipped = 0
        for meta in metas:
            if not meta["is_chapter"]:
                skipped += 1
                continue
            cid = meta["chapter_id"]
            if not force and cid in self.catalog.get("chapters", {}) and self.catalog["chapters"][cid].get("videos"):
                skipped += 1
                with_videos += 1
                continue
            entry = self.sync_single_chapter(meta, extra_pool=pool)
            synced += 1
            if entry["videos"]:
                with_videos += 1
            if delay_sec > 0:
                time.sleep(delay_sec)

        with _CATALOG_LOCK:
            self.catalog["last_sync"] = datetime.now(timezone.utc).isoformat()
            self._save_catalog()

        return {
            "started_at": started,
            "finished_at": datetime.now(timezone.utc).isoformat(),
            "classes": classes,
            "chapters_synced": synced,
            "chapters_skipped_cached": skipped,
            "chapters_with_videos": with_videos,
            "total_catalog_chapters": len(self.catalog.get("chapters", {})),
            **rss_stats,
        }

    def get_videos_for_chapter(self, chapter_id: str, refresh: bool = False) -> Dict[str, Any]:
        safe_name = os.path.basename(chapter_id)
        fpath = os.path.join(self.processed_dir, safe_name)
        if not os.path.exists(fpath):
            raise FileNotFoundError(f"Chapter {safe_name} not found")

        with open(fpath, "r", encoding="utf-8") as f:
            data = json.load(f)
        m = data.get("metadata", {})
        meta = resolve_chapter_meta(
            chapter_id=safe_name,
            filename=m.get("filename", safe_name),
            subject=m.get("subject", "General"),
            grade=str(m.get("grade", "10")),
            pages=data.get("pages", []),
        )

        # Reload catalog from disk if another process/cron updated it
        self.catalog = self._load_catalog()
        cached = self.catalog.get("chapters", {}).get(safe_name)

        if refresh or (cached is None and meta["is_chapter"]):
            entry = self.sync_single_chapter(meta)
        elif cached is not None:
            entry = cached
        else:
            entry = {
                "chapter_id": safe_name,
                "grade": meta["grade"],
                "subject": meta["subject"],
                "chapter_number": meta["chapter_number"],
                "chapter_title": meta["chapter_title"],
                "search_url": meta["search_url"],
                "synced_at": None,
                "videos": [],
            }

        return {
            **entry,
            "is_chapter": meta["is_chapter"],
            "channel_url": NCERT_CHANNEL_URL,
            "source_label": "NCERT OFFICIAL (YouTube)",
        }

    def get_status(self) -> Dict[str, Any]:
        self.catalog = self._load_catalog()
        chapters = self.catalog.get("chapters", {})
        total_videos = sum(len(c.get("videos", [])) for c in chapters.values())
        linked_chapters = sum(1 for c in chapters.values() if c.get("videos"))
        return {
            "channel_id": NCERT_CHANNEL_ID,
            "channel_url": NCERT_CHANNEL_URL,
            "last_sync": self.catalog.get("last_sync"),
            "playlists_discovered": len(self.catalog.get("playlists", [])),
            "rss_count": self.catalog.get("rss_count", 0),
            "chapters_indexed": len(chapters),
            "chapters_with_videos": linked_chapters,
            "total_videos_linked": total_videos,
        }


def _parse_classes(arg: str) -> List[str]:
    arg = (arg or "5-12").strip()
    if "-" in arg:
        start, end = arg.split("-", 1)
        return [str(i) for i in range(int(start), int(end) + 1)]
    return [c.strip() for c in arg.split(",") if c.strip()]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Auto-sync and link official NCERT YouTube videos to syllabus chapters.")
    parser.add_argument("--classes", default="5-12", help="Class range or list, e.g. '10' or '5-12'")
    parser.add_argument("--rss-only", action="store_true", help="Fast daily mode: sync only RSS feed + discovered playlists")
    parser.add_argument("--force", action="store_true", help="Force re-query all chapters even if already cached")
    parser.add_argument("--chapter", default=None, help="Sync only chapters matching substring (e.g. 'jesc111')")
    args = parser.parse_args()

    engine = NCERTVideoSyncEngine()
    classes = _parse_classes(args.classes)
    if args.rss_only:
        result = engine.sync_rss_and_playlists(classes=classes)
    else:
        result = engine.sync_chapters(classes=classes, force=args.force, only_chapter=args.chapter)
    print(json.dumps(result, indent=2))
