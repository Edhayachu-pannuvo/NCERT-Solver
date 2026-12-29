from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, FileResponse
from pydantic import BaseModel
from typing import List, Optional
from src.rag.rag_pipeline import RAGPipeline
from src.ingestion.ingest_books import DataIngestor
import os
import re
import shutil
import json

app = FastAPI(title="NCERT Solver API")

# Configurable CORS for production
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def strip_api_prefix(request: Request, call_next):
    """
    Allows both /chat and /api/chat to hit the same FastAPI routes in production
    (when Vite dev proxy is not running).
    """
    if request.url.path.startswith("/api/"):
        request.scope["path"] = request.url.path[4:]
    return await call_next(request)


# Initialize Pipeline
pipeline = RAGPipeline()
ingestor = DataIngestor()

class QueryRequest(BaseModel):
    query: str
    grade: Optional[str] = None
    subject: Optional[str] = None
    filename: Optional[str] = None
    conversation_id: Optional[str] = None

class FeedbackRequest(BaseModel):
    query: str
    answer: str
    rating: int  # 1 for good, 0 for bad
    comments: Optional[str] = None

class MissionRequest(BaseModel):
    displayName: str
    readiness: float
    subjects_mastery: dict
    recent_activity: List[dict]
    persona: str

@app.get("/")
async def root():
    return {"message": "NCERT Solver API is running"}


@app.get("/health")
async def health():
    chapters_count = (
        len([f for f in os.listdir("data/processed") if f.endswith(".json")])
        if os.path.exists("data/processed")
        else 0
    )
    return {
        "status": "ok",
        "vector_store_mode": "pinecone" if pipeline.vector_store.use_pinecone else "local_tfidf",
        "chunks_indexed": len(pipeline.vector_store.local_docs) if not pipeline.vector_store.use_pinecone else None,
        "llm_providers": [llm.__class__.__name__ for llm in pipeline.llms],
        "chapters_count": chapters_count,
    }


@app.post("/chat")
async def chat(
    request: QueryRequest,
    x_openrouter_key: Optional[str] = Header(default=None),
    x_gemini_key: Optional[str] = Header(default=None),
    x_ai_model: Optional[str] = Header(default=None),
):
    if not (request.query or "").strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    try:
        response = pipeline.generate_response(
            query=request.query.strip(),
            grade=request.grade,
            subject=request.subject,
            filename=request.filename,
            user_openrouter_key=x_openrouter_key,
            user_gemini_key=x_gemini_key,
            user_model=x_ai_model,
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    grade: str = Form(...),
    subject: str = Form(...)
):
    safe_filename = os.path.basename(file.filename or "")
    if not safe_filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
    safe_filename = re.sub(r"[^A-Za-z0-9._-]", "_", safe_filename)
    safe_grade = re.sub(r"[^A-Za-z0-9_-]", "", grade) or "10"
    safe_subject = re.sub(r"[^A-Za-z0-9 _-]", "", subject).strip() or "General"

    save_dir = os.path.join("data/raw", safe_grade, safe_subject)
    os.makedirs(save_dir, exist_ok=True)
    
    file_path = os.path.join(save_dir, safe_filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    try:
        ingestor.ingest_file(file_path)
        pipeline.vector_store.index_processed_files()
        return {"status": "success", "message": f"File {safe_filename} uploaded and indexed."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")

@app.post("/feedback")
async def feedback(request: FeedbackRequest):
    os.makedirs("data", exist_ok=True)
    feedback_path = "data/feedback.jsonl"
    with open(feedback_path, "a", encoding="utf-8") as f:
        f.write(request.model_dump_json() + "\n")
    return {"status": "success"}

@app.get("/library")
async def get_library(grade: Optional[str] = None):
    """
    Returns a list of all processed chapters/books using their PDF filenames as titles,
    optionally filtered by grade (5-12), along with available_grades.
    """
    processed_dir = "data/processed"
    if not os.path.exists(processed_dir):
        return {"subjects": [], "available_grades": [], "supported_grades": ["5", "6", "7", "8", "9", "10", "11", "12"]}
    
    library = {}
    available_grades = set()
    
    for filename in os.listdir(processed_dir):
        if filename.endswith(".json"):
            file_path = os.path.join(processed_dir, filename)
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                
                metadata = data.get("metadata", {})
                subject = metadata.get("subject", "General")
                item_grade = str(metadata.get("grade", "10"))
                available_grades.add(item_grade)

                if grade and item_grade != str(grade):
                    continue

                filename_base = metadata.get("filename", filename)

                # Rename Social Science subjects to specific disciplines
                if "jess1" in filename_base or subject == "Social1":
                    subject = "Geography"
                elif "jess2" in filename_base or "Social-Economics" in subject:
                    subject = "Economics"
                elif "jess4" in filename_base or "Social-Politics" in subject:
                    subject = "Politics"
                elif "jess3" in filename_base:
                    subject = "History"
                
                title = metadata.get("filename", filename)

                if subject not in library:
                    library[subject] = []
                
                library[subject].append({
                    "id": filename,
                    "title": title,
                    "grade": item_grade,
                    "filename": metadata.get("filename")
                })
            except Exception as e:
                print(f"Error processing {filename}: {e}")
                
    formatted_library = []
    for subject, chapters in library.items():
        formatted_library.append({
            "subject": subject,
            "chapters": chapters
        })
        
    return {
        "subjects": formatted_library,
        "available_grades": sorted(available_grades, key=lambda x: int(x) if x.isdigit() else 99),
        "supported_grades": ["5", "6", "7", "8", "9", "10", "11", "12"],
    }


_sync_state = {"running": False, "last_result": None}


class SyncRequest(BaseModel):
    classes: Optional[str] = "5-12"
    force: Optional[bool] = False


@app.get("/sync/status")
async def get_sync_status():
    from src.ingestion.ncert_sync import MANIFEST_PATH, DEFAULT_NCERT_CATALOG
    manifest = {"last_sync": None, "books": {}, "source": "https://ncert.nic.in/textbook.php"}
    if os.path.exists(MANIFEST_PATH):
        try:
            with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
                manifest = json.load(f)
        except Exception:
            pass

    processed_count = len([f for f in os.listdir("data/processed") if f.endswith(".json")]) if os.path.exists("data/processed") else 0
    return {
        "running": _sync_state["running"],
        "last_sync": manifest.get("last_sync"),
        "source": manifest.get("source"),
        "synced_books_count": len(manifest.get("books", {})),
        "processed_chapters_count": processed_count,
        "supported_classes": list(DEFAULT_NCERT_CATALOG.keys()),
        "last_result": _sync_state["last_result"],
    }


@app.post("/webhook/ncert-sync")
async def webhook_ncert_sync(
    request: SyncRequest = SyncRequest(),
    x_webhook_secret: Optional[str] = Header(default=None),
):
    """
    Webhook / trigger endpoint to sync official NCERT textbooks (Classes 5-12)
    and refresh the vector index automatically.
    """
    expected_secret = os.getenv("NCERT_WEBHOOK_SECRET")
    if expected_secret and x_webhook_secret != expected_secret:
        raise HTTPException(status_code=403, detail="Invalid webhook secret")

    if _sync_state["running"]:
        return {"status": "already_running", "message": "NCERT sync is already in progress."}

    import threading
    from src.ingestion.ncert_sync import NCERTSyncEngine, parse_classes_arg

    def _run_sync():
        _sync_state["running"] = True
        try:
            engine = NCERTSyncEngine()
            res = engine.sync_classes(parse_classes_arg(request.classes or "5-12"), force=bool(request.force))
            pipeline.vector_store.index_processed_files()
            # Invalidate rendered PNG cache so revised NCERT PDFs show fresh pages/figures
            if os.path.exists("data/cache"):
                shutil.rmtree("data/cache", ignore_errors=True)
            # Also refresh official NCERT video links for synced classes
            try:
                from src.ingestion.video_sync import NCERTVideoSyncEngine
                v_engine = NCERTVideoSyncEngine()
                res["videos_sync"] = v_engine.sync_rss_and_playlists(classes=parse_classes_arg(request.classes or "5-12"))
            except Exception as ve:
                res["videos_sync_error"] = str(ve)
            _sync_state["last_result"] = res
        except Exception as e:
            _sync_state["last_result"] = {"error": str(e)}
        finally:
            _sync_state["running"] = False

    threading.Thread(target=_run_sync, daemon=True).start()
    return {"status": "started", "classes": request.classes or "5-12"}


_video_sync_state = {"running": False, "last_result": None}


class VideoSyncRequest(BaseModel):
    classes: Optional[str] = "5-12"
    rss_only: Optional[bool] = False
    force: Optional[bool] = False


@app.get("/videos/status")
async def get_videos_status():
    from src.ingestion.video_sync import NCERTVideoSyncEngine
    engine = NCERTVideoSyncEngine()
    return {
        "running": _video_sync_state["running"],
        "last_result": _video_sync_state["last_result"],
        **engine.get_status(),
    }


@app.get("/videos/{chapter_id}")
async def get_chapter_videos(chapter_id: str, refresh: bool = False):
    """
    Returns official NCERT YouTube videos automatically linked to a chapter.
    Uses cached data/video_catalog.json and dynamically queries @NCERTOFFICIAL
    when missing or when refresh=true.
    """
    from src.ingestion.video_sync import NCERTVideoSyncEngine
    safe_name = os.path.basename(chapter_id)
    engine = NCERTVideoSyncEngine()
    try:
        return engine.get_videos_for_chapter(safe_name, refresh=refresh)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Chapter not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load chapter videos: {e}")


@app.post("/webhook/ncert-videos-sync")
async def webhook_ncert_videos_sync(
    request: VideoSyncRequest = VideoSyncRequest(),
    x_webhook_secret: Optional[str] = Header(default=None),
):
    """
    Webhook / trigger endpoint to discover new official NCERT videos (RSS, playlists,
    and channel search) and automatically link them to syllabus chapters.
    """
    expected_secret = os.getenv("NCERT_WEBHOOK_SECRET")
    if expected_secret and x_webhook_secret != expected_secret:
        raise HTTPException(status_code=403, detail="Invalid webhook secret")

    if _video_sync_state["running"]:
        return {"status": "already_running", "message": "NCERT video sync is already in progress."}

    import threading
    from src.ingestion.video_sync import NCERTVideoSyncEngine, _parse_classes

    def _run_video_sync():
        _video_sync_state["running"] = True
        try:
            engine = NCERTVideoSyncEngine()
            classes = _parse_classes(request.classes or "5-12")
            if request.rss_only:
                res = engine.sync_rss_and_playlists(classes=classes)
            else:
                res = engine.sync_chapters(classes=classes, force=bool(request.force))
            _video_sync_state["last_result"] = res
        except Exception as e:
            _video_sync_state["last_result"] = {"error": str(e)}
        finally:
            _video_sync_state["running"] = False

    threading.Thread(target=_run_video_sync, daemon=True).start()
    return {"status": "started", "classes": request.classes or "5-12", "rss_only": bool(request.rss_only)}

@app.get("/chapter/{chapter_id}")
async def get_chapter(chapter_id: str):
    """
    Returns full textbook pages and generated tour steps for a processed chapter JSON.
    """
    safe_name = os.path.basename(chapter_id)
    file_path = os.path.join("data/processed", safe_name)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Chapter not found")

    try:
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read chapter: {e}")

    metadata = data.get("metadata", {})
    pages = data.get("pages", [])
    subject = metadata.get("subject", "General")
    filename_base = metadata.get("filename", safe_name)
    if "jess1" in filename_base or subject == "Social1":
        subject = "Geography"
    elif "jess2" in filename_base or "Social-Economics" in subject:
        subject = "Economics"
    elif "jess4" in filename_base or "Social-Politics" in subject:
        subject = "Politics"
    elif "jess3" in filename_base:
        subject = "History"

    from src.api.lesson_builder import build_lesson_tour_steps
    tour_steps = build_lesson_tour_steps(pages, subject, filename_base)

    # Mark pages that contain Activity/Figure boxes so the UI can show the visual crop
    source_pdf = metadata.get("source", "")
    if source_pdf and os.path.exists(source_pdf):
        try:
            import fitz
            doc = fitz.open(source_pdf)
            for p in pages:
                pno = int(p.get("page_number", 1)) - 1
                if 0 <= pno < len(doc):
                    pg = doc[pno]
                    has_fig = bool(pg.search_for("Figure") or pg.search_for("Activity"))
                    p["has_visual"] = has_fig
            doc.close()
        except Exception:
            pass

    return {
        "id": safe_name,
        "title": filename_base,
        "subject": subject,
        "grade": metadata.get("grade", "10"),
        "pages": pages,
        "tour_steps": tour_steps
    }


def _resolve_chapter_pdf(chapter_id: str) -> str:
    safe_name = os.path.basename(chapter_id)
    file_path = os.path.join("data/processed", safe_name)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Chapter not found")
    with open(file_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    source_pdf = data.get("metadata", {}).get("source", "")
    if not source_pdf or not os.path.exists(source_pdf):
        raise HTTPException(status_code=404, detail="Source PDF not found")
    return source_pdf


def _is_cache_fresh(cache_path: str, pdf_path: str) -> bool:
    return os.path.exists(cache_path) and os.path.getmtime(cache_path) >= os.path.getmtime(pdf_path)


@app.get("/page-image/{chapter_id}/{page_number}")
async def get_page_image(chapter_id: str, page_number: int):
    """
    Renders an official NCERT textbook page as a crisp PNG image (with fresh disk cache).
    """
    import fitz

    if page_number < 1:
        raise HTTPException(status_code=400, detail="page_number must be >= 1")

    pdf_path = _resolve_chapter_pdf(chapter_id)
    safe_id = re.sub(r"[^A-Za-z0-9._-]", "_", os.path.basename(chapter_id))
    cache_dir = "data/cache/pages"
    os.makedirs(cache_dir, exist_ok=True)
    cache_path = os.path.join(cache_dir, f"{safe_id}_p{page_number}.png")

    if _is_cache_fresh(cache_path, pdf_path):
        return FileResponse(
            cache_path,
            media_type="image/png",
            headers={"Cache-Control": "public, max-age=86400"},
        )

    doc = fitz.open(pdf_path)
    idx = page_number - 1
    if idx < 0 or idx >= len(doc):
        doc.close()
        raise HTTPException(status_code=404, detail="Page out of range")

    pix = doc[idx].get_pixmap(dpi=150)
    pix.save(cache_path)
    doc.close()
    return FileResponse(
        cache_path,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/figure-image/{chapter_id}/{page_number}")
async def get_figure_image(chapter_id: str, page_number: int):
    """
    Crops the Activity / Figure visual region from the official NCERT PDF page (with fresh disk cache).
    """
    import fitz

    if page_number < 1:
        raise HTTPException(status_code=400, detail="page_number must be >= 1")

    pdf_path = _resolve_chapter_pdf(chapter_id)
    safe_id = re.sub(r"[^A-Za-z0-9._-]", "_", os.path.basename(chapter_id))
    cache_dir = "data/cache/figures"
    os.makedirs(cache_dir, exist_ok=True)
    cache_path = os.path.join(cache_dir, f"{safe_id}_p{page_number}.png")

    if _is_cache_fresh(cache_path, pdf_path):
        return FileResponse(
            cache_path,
            media_type="image/png",
            headers={"Cache-Control": "public, max-age=86400"},
        )

    doc = fitz.open(pdf_path)
    idx = page_number - 1
    if idx < 0 or idx >= len(doc):
        doc.close()
        raise HTTPException(status_code=404, detail="Page out of range")

    page = doc[idx]
    rects = page.search_for("Activity") + page.search_for("Figure")
    if rects:
        min_y = max(0, min(r.y0 for r in rects) - 20)
        max_y = min(page.rect.height, max(r.y1 for r in rects) + 210)
        clip = fitz.Rect(20, min_y, page.rect.width - 20, max_y)
        pix = page.get_pixmap(dpi=160, clip=clip)
    else:
        pix = page.get_pixmap(dpi=140)

    pix.save(cache_path)
    doc.close()
    return FileResponse(
        cache_path,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=86400"},
    )

@app.post("/assessment")
async def generate_assessment(
    request: QueryRequest,
    x_openrouter_key: Optional[str] = Header(default=None),
    x_gemini_key: Optional[str] = Header(default=None),
    x_ai_model: Optional[str] = Header(default=None),
):
    """
    Generates flashcards and quizzes based on a topic or subject context.
    """
    try:
        # 1. Determine Namespace for retrieval
        namespace = None
        if request.subject and request.grade:
            namespace = f"{request.subject}_{request.grade}".replace(" ", "_")
        
        # 2. Retrieve context
        filters = {"filename": request.filename} if request.filename else None
        docs = pipeline.vector_store.search(request.query, namespace=namespace, k=8, filter=filters)
        
        if not docs:
            # Fallback: if no specific query matches, just get general subject context
            docs = pipeline.vector_store.search(request.subject or "NCERT", namespace=namespace, k=8, filter=filters)
            
        if not docs:
            raise HTTPException(status_code=404, detail="No content found to generate assessment.")
            
        context = "\n---\n".join([doc.page_content for doc in docs])
        
        # 3. Generate structured assessment
        prompt = f"""You are an educational assessment expert for NCERT curriculum. 
Using the context below, generate high-quality study materials for a student.

Context:
{context}

Output strictly in JSON format with the following structure:
{{
  "topic": "The main topic name",
  "flashcards": [
    {{"q": "Question/Term", "a": "Concise answer/definition"}},
    ... (at least 4)
  ],
  "quiz": [
    {{
      "q": "Multiple choice question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct": "Exact string of the correct option"
    }},
    ... (at least 3)
  ]
}}

Ensure questions are diverse and cover key concepts from the context.
"""
        raw_response = pipeline.generate_text(
            prompt,
            user_openrouter_key=x_openrouter_key,
            user_gemini_key=x_gemini_key,
            user_model=x_ai_model,
        )
        
        # Robust JSON extraction
        import re
        try:
            start_idx = raw_response.find('{')
            end_idx = raw_response.rfind('}')
            
            if start_idx != -1 and end_idx != -1:
                clean_json = raw_response[start_idx : end_idx + 1]
                return json.loads(clean_json)
            else:
                raise ValueError("No JSON object found in response")
        except json.JSONDecodeError:
            print(f"JSON Parsing Failed. Raw output:\n{raw_response}")
            raise
    except Exception as e:
        print(f"Assessment generation error: {e}")
        return {
            "topic": request.subject or "Study Session",
            "flashcards": [
                {"q": "Error generating flashcards", "a": "Please try a more specific topic."}
            ],
            "quiz": []
        }

@app.post("/mission")
async def generate_mission(
    request: MissionRequest,
    x_openrouter_key: Optional[str] = Header(default=None),
    x_gemini_key: Optional[str] = Header(default=None),
    x_ai_model: Optional[str] = Header(default=None),
):
    """
    Analyzes student data via LLM to generate a personalized daily mission.
    """
    try:
        stats_context = f"""
        Student: {request.displayName}
        Persona: {request.persona}
        Current Readiness: {request.readiness}%
        Subject Mastery: {json.dumps(request.subjects_mastery)}
        Recent Activity: {json.dumps(request.recent_activity[:3])}
        """

        prompt = f"""You are an expert academic coach. Based on the student stats below, generate ONE high-impact 'Daily Mission' to help them improve.
        
        {stats_context}
        
        Requirements:
        1. Be specific (mention a subject or concept based on their low mastery).
        2. Be encouraging but direct.
        3. Output strictly in JSON format:
        {{
          "mission_title": "Short catchy title",
          "description": "Specific action to take",
          "target_subject": "Science/Math/etc",
          "reward_points": 50
        }}
        """
        
        raw_response = pipeline.generate_text(
            prompt,
            user_openrouter_key=x_openrouter_key,
            user_gemini_key=x_gemini_key,
            user_model=x_ai_model,
        )
        
        clean_json = raw_response.strip()
        if clean_json.startswith("```json"):
            clean_json = clean_json.split("```json")[1].split("```")[0].strip()
        elif clean_json.startswith("```"):
            clean_json = clean_json.split("```")[1].split("```")[0].strip()
            
        return json.loads(clean_json)
    except Exception as e:
        print(f"Mission generation error: {e}")
        return {
            "mission_title": "Concept Deep Dive",
            "description": "Re-examine your last studied chapter to solidify understanding.",
            "target_subject": "General",
            "reward_points": 20
        }

@app.post("/mindmap")
async def generate_mindmap(
    request: QueryRequest,
    x_openrouter_key: Optional[str] = Header(default=None),
    x_gemini_key: Optional[str] = Header(default=None),
    x_ai_model: Optional[str] = Header(default=None),
):
    """
    Generates a Mermaid.js mindmap script based on a topic or chapter context.
    """
    try:
        # 1. Determine Namespace
        namespace = None
        if request.subject and request.grade:
            namespace = f"{request.subject}_{request.grade}".replace(" ", "_")
        
        # 2. Retrieve context for the mindmap
        filters = {"filename": request.filename} if request.filename else None
        docs = pipeline.vector_store.search(request.query, namespace=namespace, k=10, filter=filters)
        
        if not docs:
            docs = pipeline.vector_store.search(request.subject or "NCERT", namespace=namespace, k=10, filter=filters)
            
        if not docs:
            raise HTTPException(status_code=404, detail="No content found to generate mindmap.")
            
        context = "\n---\n".join([doc.page_content for doc in docs])
        
        # 3. Generate structured mindmap script
        prompt = f"""Create a Mermaid.js mindmap for: {request.query}.
        
        Rules:
        1. Start strictly with 'mindmap'.
        2. Next line must be '  root(({request.query}))'.
        3. Use indentation for branches.
        4. No descriptions with colons (:), just short distinctive concepts.
        5. Output ONLY the code.

        Context to use:
        {context[:500]}...
        """
        mindmap_script = pipeline.generate_text(
            prompt,
            user_openrouter_key=x_openrouter_key,
            user_gemini_key=x_gemini_key,
            user_model=x_ai_model,
        )
        
        # Clean response
        import re
        raw_text = mindmap_script.strip()
        
        # 1. Extract code block if present
        code_block_pattern = r"```(?:mermaid)?(.*?)```"
        match = re.search(code_block_pattern, raw_text, re.DOTALL)
        if match:
            raw_text = match.group(1).strip()
        
        # 2. Check if valid mermaid
        if raw_text.startswith("mindmap"):
            clean_script = raw_text
        else:
            # FALLBACK: Convert structured text/outline to Mindmap
            lines = raw_text.split('\n')
            
            # Remove empty lines
            lines = [l for l in lines if l.strip()]
            
            clean_lines = ["mindmap"]
            # Root node
            clean_lines.append(f'  root(("{request.query}"))')
            
            for line in lines:
                stripped = line.lstrip()
                if not stripped: continue
                    
                # Calculate indent level (2 spaces = 1 level approx)
                indent_len = len(line) - len(stripped)
                level = (indent_len // 2) + 2 # Base indent is 2
                
                # Sanitize content
                # 1. Remove bullets
                content = re.sub(r"^[-*•0-9.]+\s*", "", stripped)
                # 2. Escape quotes and parens which break mermaid
                content = content.replace('"', "'").replace("(", "[").replace(")", "]")
                # 3. Limit length
                if len(content) > 50: content = content[:47] + "..."
                
                if not content: continue
                
                # Mermaid needs at least 2 spaces indent
                indent_str = " " * max(4, level * 2) 
                clean_lines.append(f"{indent_str}{content}")
                
            clean_script = "\n".join(clean_lines)
            
        return {"mindmap": clean_script}
    except Exception as e:
        print(f"MindMap generation error: {e}")
        return {"mindmap": f"mindmap\n  root((Error))\n    Failed to generate\n    {str(e)[:50]}"}

@app.post("/visual-solve")
async def visual_solve(
    file: UploadFile = File(...),
    grade: Optional[str] = Form(None),
    subject: Optional[str] = Form(None)
):
    """
    Analyzes an image (problem/diagram) and provides a solution using Vision LLM and RAG.
    """
    try:
        # 1. Save temp image
        temp_dir = "data/temp_uploads"
        os.makedirs(temp_dir, exist_ok=True)
        file_path = os.path.join(temp_dir, file.filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # 2. Extract context using Vision (Gemini)
        # Try to find Gemini in the pipeline
        gemini = next((llm for llm in pipeline.llms if "GeminiLLM" in str(type(llm))), None)
        
        if not gemini:
            # Fallback to OCR if Gemini Vision is not configured
            from src.ocr.ocr_engine import OCREngine
            ocr = OCREngine()
            extracted_text = ocr.extract_text_from_image(file_path)
            query = extracted_text
            vision_analysis = "Self-extracted text via OCR."
        else:
            # Step A: Get a descriptive analysis/extraction from Gemini Vision
            vision_prompt = """You are an NCERT AI assistant. 
            Analyze this image from a textbook or student notebook. 
            1. Extract any text or math problems.
            2. Describe any diagrams or graphs.
            3. Formulate a search query to find this topic in NCERT textbooks.
            
            Output in JSON format:
            {
              "extracted_query": "The text/problem found",
              "visual_description": "Description of diagrams",
              "search_query": "Key terms for RAG search"
            }
            """
            analysis_json = gemini.generate_from_image(vision_prompt, file_path)
            
            # Simple cleaning for JSON
            try:
                clean_json = analysis_json.strip()
                if clean_json.startswith("```json"): clean_json = clean_json.split("```json")[1].split("```")[0].strip()
                elif clean_json.startswith("```"): clean_json = clean_json.split("```")[1].split("```")[0].strip()
                analysis = json.loads(clean_json)
                query = analysis.get("search_query", analysis.get("extracted_query", ""))
                vision_analysis = analysis.get("visual_description", "")
            except:
                query = "Problem from image"
                vision_analysis = analysis_json

        # 3. Perform RAG with the extracted query
        namespace = f"{subject}_{grade}".replace(" ", "_") if subject and grade else None
        docs = pipeline.vector_store.search(query, namespace=namespace, k=3)
        context = "\n---\n".join([doc.page_content for doc in docs]) if docs else "No direct text context found."

        # 4. Generate Final Solution
        final_prompt = f"""You are an elite NCERT tutor. 
        Solve the student's problem based on the visual input and retrieved textbook context.
        
        Visual Description: {vision_analysis}
        NCERT Context: {context}
        Extracted Problem: {query}
        
        Provide a detailed, step-by-step solution. If it's a diagram, explain its components based on NCERT syllabus.
        """
        
        solution = pipeline.generate_text(final_prompt)
        
        # Cleanup
        os.remove(file_path)
        
        return {
            "solution": solution,
            "query": query,
            "citations": [
                {"source": doc.metadata.get("filename"), "page": doc.metadata.get("page")} 
                for doc in docs
            ] if docs else []
        }
    except Exception as e:
        print(f"Visual solve error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
