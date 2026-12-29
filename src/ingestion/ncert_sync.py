import argparse
import json
import os
import re
import zipfile
from datetime import datetime, timezone
from typing import Dict, List, Optional
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError

from src.ingestion.ingest_books import DataIngestor

NCERT_BASE_URL = "https://ncert.nic.in"
NCERT_TEXTBOOK_PAGE = f"{NCERT_BASE_URL}/textbook.php"
NCERT_PDF_BASE = f"{NCERT_BASE_URL}/textbook/pdf"
MANIFEST_PATH = "data/sync_manifest.json"

# Official NCERT book codes (English medium) for Classes 5-12
# Dynamic discovery from ncert.nic.in/textbook.php supplements this catalog
# whenever NCERT adds new books or updates codes.
DEFAULT_NCERT_CATALOG: Dict[str, List[Dict[str, str]]] = {
    "5": [
        {"code": "eeap1", "subject": "English", "title": "Marigold"},
        {"code": "eemh1", "subject": "Maths", "title": "Math-Magic"},
        {"code": "eeev1", "subject": "EVS", "title": "Looking Around"},
        {"code": "ehhn1", "subject": "Hindi", "title": "Rimjhim"},
    ],
    "6": [
        {"code": "fecu1", "subject": "Science", "title": "Curiosity"},
        {"code": "fegp1", "subject": "Maths", "title": "Ganita Prakash"},
        {"code": "fepr1", "subject": "English", "title": "Poorvi"},
        {"code": "fees1", "subject": "Social Science", "title": "Exploring Society"},
        {"code": "fhml1", "subject": "Hindi", "title": "Malhar"},
    ],
    "7": [
        {"code": "gesc1", "subject": "Science", "title": "Science"},
        {"code": "gemh1", "subject": "Maths", "title": "Mathematics"},
        {"code": "gehc1", "subject": "English", "title": "Honeycomb"},
        {"code": "gess1", "subject": "History", "title": "Our Pasts II"},
        {"code": "gess2", "subject": "Geography", "title": "Our Environment"},
        {"code": "gess3", "subject": "Politics", "title": "Social and Political Life II"},
        {"code": "ghvs1", "subject": "Hindi", "title": "Vasant"},
    ],
    "8": [
        {"code": "hesc1", "subject": "Science", "title": "Science"},
        {"code": "hemh1", "subject": "Maths", "title": "Mathematics"},
        {"code": "hehd1", "subject": "English", "title": "Honeydew"},
        {"code": "hess1", "subject": "History", "title": "Our Pasts III"},
        {"code": "hess2", "subject": "Geography", "title": "Resources and Development"},
        {"code": "hess3", "subject": "Politics", "title": "Social and Political Life III"},
        {"code": "hhvs1", "subject": "Hindi", "title": "Vasant"},
    ],
    "9": [
        {"code": "iesc1", "subject": "Science", "title": "Science"},
        {"code": "iemh1", "subject": "Maths", "title": "Mathematics"},
        {"code": "iebe1", "subject": "English", "title": "Beehive"},
        {"code": "iemo1", "subject": "English", "title": "Moments"},
        {"code": "iess1", "subject": "Geography", "title": "Contemporary India I"},
        {"code": "iess2", "subject": "Economics", "title": "Economics"},
        {"code": "iess3", "subject": "History", "title": "India and the Contemporary World I"},
        {"code": "iess4", "subject": "Politics", "title": "Democratic Politics I"},
        {"code": "ihks1", "subject": "Hindi", "title": "Kshitij"},
    ],
    "10": [
        {"code": "jesc1", "subject": "Science", "title": "Science"},
        {"code": "jemh1", "subject": "Maths", "title": "Mathematics"},
        {"code": "jeff1", "subject": "English", "title": "First Flight"},
        {"code": "jefp1", "subject": "English", "title": "Footprints without Feet"},
        {"code": "jess1", "subject": "Geography", "title": "Contemporary India II"},
        {"code": "jess2", "subject": "Economics", "title": "Understanding Economic Development"},
        {"code": "jess3", "subject": "History", "title": "India and the Contemporary World II"},
        {"code": "jess4", "subject": "Politics", "title": "Democratic Politics II"},
        {"code": "jhsp1", "subject": "Hindi", "title": "Sparsh"},
    ],
    "11": [
        {"code": "keph1", "subject": "Physics", "title": "Physics Part I"},
        {"code": "keph2", "subject": "Physics", "title": "Physics Part II"},
        {"code": "kech1", "subject": "Chemistry", "title": "Chemistry Part I"},
        {"code": "kech2", "subject": "Chemistry", "title": "Chemistry Part II"},
        {"code": "kebo1", "subject": "Biology", "title": "Biology"},
        {"code": "kemh1", "subject": "Maths", "title": "Mathematics"},
        {"code": "keac1", "subject": "Accountancy", "title": "Financial Accounting I"},
        {"code": "kebs1", "subject": "Business Studies", "title": "Business Studies"},
        {"code": "keec1", "subject": "Economics", "title": "Indian Economic Development"},
        {"code": "kehl1", "subject": "English", "title": "Hornbill"},
    ],
    "12": [
        {"code": "leph1", "subject": "Physics", "title": "Physics Part I"},
        {"code": "leph2", "subject": "Physics", "title": "Physics Part II"},
        {"code": "lech1", "subject": "Chemistry", "title": "Chemistry Part I"},
        {"code": "lech2", "subject": "Chemistry", "title": "Chemistry Part II"},
        {"code": "lebo1", "subject": "Biology", "title": "Biology"},
        {"code": "lemh1", "subject": "Maths", "title": "Mathematics Part I"},
        {"code": "lemh2", "subject": "Maths", "title": "Mathematics Part II"},
        {"code": "leac1", "subject": "Accountancy", "title": "Accountancy Part I"},
        {"code": "lebs1", "subject": "Business Studies", "title": "Business Studies Part I"},
        {"code": "leec1", "subject": "Economics", "title": "Introductory Microeconomics"},
        {"code": "lefl1", "subject": "English", "title": "Flamingo"},
    ],
}

GRADE_PREFIX_MAP = {
    "e": "5",
    "f": "6",
    "g": "7",
    "h": "8",
    "i": "9",
    "j": "10",
    "k": "11",
    "l": "12",
}


class NCERTSyncEngine:
    def __init__(self, raw_dir="data/raw", processed_dir="data/processed", manifest_path=MANIFEST_PATH):
        self.raw_dir = raw_dir
        self.processed_dir = processed_dir
        self.manifest_path = manifest_path
        self.ingestor = DataIngestor(raw_dir=raw_dir, processed_dir=processed_dir)
        self.manifest = self._load_manifest()

    def _load_manifest(self) -> Dict:
        if os.path.exists(self.manifest_path):
            try:
                with open(self.manifest_path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return {
            "last_sync": None,
            "source": NCERT_TEXTBOOK_PAGE,
            "books": {},
            "discovered_codes": [],
        }

    def _save_manifest(self):
        os.makedirs(os.path.dirname(self.manifest_path), exist_ok=True)
        with open(self.manifest_path, "w", encoding="utf-8") as f:
            json.dump(self.manifest, f, indent=2)

    def discover_live_catalog(self) -> Dict[str, List[Dict[str, str]]]:
        """
        Scrapes https://ncert.nic.in/textbook.php for any newly added book codes
        and merges them into DEFAULT_NCERT_CATALOG.
        """
        catalog = {g: [dict(b) for b in books] for g, books in DEFAULT_NCERT_CATALOG.items()}
        try:
            req = Request(NCERT_TEXTBOOK_PAGE, headers={"User-Agent": "NCERT-Solver-AutoSync/1.0"})
            with urlopen(req, timeout=15) as resp:
                html = resp.read().decode("utf-8", errors="ignore")

            # NCERT textbook.php embeds JS mappings like textbook.php?jesc1=0-13
            found_codes = set(re.findall(r"textbook\.php\?([efghijkl][a-z]{3}\d)=", html))
            self.manifest["discovered_codes"] = sorted(found_codes)

            code_subject_hints = {
                "sc": "Science", "cu": "Science", "mh": "Maths", "gp": "Maths",
                "ph": "Physics", "ch": "Chemistry", "bo": "Biology",
                "ac": "Accountancy", "bs": "Business Studies", "ec": "Economics",
                "ss": "Social Science", "es": "Social Science", "ev": "EVS",
                "en": "English", "ff": "English", "fp": "English", "pr": "English", "hl": "English", "fl": "English",
                "hn": "Hindi", "sp": "Hindi", "ks": "Hindi", "ml": "Hindi", "vs": "Hindi",
                "sk": "Sanskrit", "cs": "Computer Science", "ip": "Informatics Practices",
                "py": "Psychology", "sy": "Sociology", "ps": "Political Science", "hs": "History", "gg": "Geography",
            }
            known = {b["code"] for books in catalog.values() for b in books}
            for code in sorted(found_codes):
                if code not in known:
                    grade = GRADE_PREFIX_MAP.get(code[0])
                    if grade:
                        inferred_subj = code_subject_hints.get(code[2:4], f"Subject ({code[2:4].upper()})")
                        catalog[grade].append({
                            "code": code,
                            "subject": inferred_subj,
                            "title": f"NCERT {inferred_subj} ({code})",
                        })
        except Exception as e:
            print(f"Live catalog discovery skipped ({e}); using built-in Classes 5-12 catalog.")
        return catalog

    def _head_metadata(self, url: str) -> Optional[Dict[str, str]]:
        try:
            req = Request(url, method="HEAD", headers={"User-Agent": "NCERT-Solver-AutoSync/1.0"})
            with urlopen(req, timeout=15) as resp:
                return {
                    "etag": resp.headers.get("ETag", ""),
                    "last_modified": resp.headers.get("Last-Modified", ""),
                    "content_length": resp.headers.get("Content-Length", ""),
                }
        except (HTTPError, URLError, Exception):
            return None

    def sync_classes(self, classes: List[str], force: bool = False) -> Dict:
        catalog = self.discover_live_catalog()
        summary = {
            "started_at": datetime.now(timezone.utc).isoformat(),
            "classes": classes,
            "downloaded": [],
            "skipped_up_to_date": [],
            "errors": [],
        }

        for grade in classes:
            books = catalog.get(str(grade), [])
            for book in books:
                code = book["code"]
                subject = book["subject"]
                zip_url = f"{NCERT_PDF_BASE}/{code}dd.zip"

                remote_meta = self._head_metadata(zip_url)
                if not remote_meta:
                    summary["errors"].append({"code": code, "grade": grade, "reason": "unreachable_or_missing"})
                    continue

                prev_meta = self.manifest["books"].get(code, {})
                is_same = (
                    not force
                    and prev_meta.get("etag") == remote_meta.get("etag")
                    and prev_meta.get("last_modified") == remote_meta.get("last_modified")
                    and prev_meta.get("content_length") == remote_meta.get("content_length")
                    and prev_meta.get("ingested")
                )
                if is_same:
                    summary["skipped_up_to_date"].append(code)
                    continue

                # Download & extract zip
                target_dir = os.path.join(self.raw_dir, str(grade), subject)
                os.makedirs(target_dir, exist_ok=True)
                zip_path = os.path.join(target_dir, f"{code}.zip")

                try:
                    req = Request(zip_url, headers={"User-Agent": "NCERT-Solver-AutoSync/1.0"})
                    with urlopen(req, timeout=60) as resp, open(zip_path, "wb") as out:
                        out.write(resp.read())

                    with zipfile.ZipFile(zip_path, "r") as zf:
                        zf.extractall(target_dir)

                    for fname in os.listdir(target_dir):
                        if fname.lower().endswith(".pdf") and fname.lower().startswith(code):
                            self.ingestor.ingest_file(os.path.join(target_dir, fname))

                    self.manifest["books"][code] = {
                        **remote_meta,
                        "grade": str(grade),
                        "subject": subject,
                        "title": book["title"],
                        "ingested": True,
                        "synced_at": datetime.now(timezone.utc).isoformat(),
                    }
                    summary["downloaded"].append(code)
                except Exception as e:
                    summary["errors"].append({"code": code, "grade": grade, "reason": str(e)})

        self.manifest["last_sync"] = datetime.now(timezone.utc).isoformat()
        self._save_manifest()
        summary["finished_at"] = datetime.now(timezone.utc).isoformat()
        return summary


def parse_classes_arg(arg: str) -> List[str]:
    arg = (arg or "5-12").strip()
    if "-" in arg:
        start, end = arg.split("-", 1)
        return [str(i) for i in range(int(start), int(end) + 1)]
    return [c.strip() for c in arg.split(",") if c.strip()]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Auto-sync official NCERT textbooks for Classes 5-12.")
    parser.add_argument("--classes", default="5-12", help="Class range or list, e.g. '5-12' or '10,11,12'")
    parser.add_argument("--force", action="store_true", help="Force re-download even if ETag/Last-Modified match")
    args = parser.parse_args()

    engine = NCERTSyncEngine()
    result = engine.sync_classes(parse_classes_arg(args.classes), force=args.force)
    print(json.dumps(result, indent=2))
