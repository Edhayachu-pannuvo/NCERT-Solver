import os
import re
import json
import langdetect
from dotenv import load_dotenv
from src.ingestion.vector_store import VectorStoreManager


class ExtractiveFallbackLLM:
    """
    Deterministic NCERT-grounded fallback synthesizer used when no external LLM
    (OpenRouter, Ollama, Gemini, or local OpenVINO model) is configured.
    """

    def generate(self, prompt: str) -> str:
        # 1. Detect if prompt expects Assessment JSON
        if '"flashcards"' in prompt and '"quiz"' in prompt:
            return self._generate_assessment_json(prompt)

        # 2. Detect if prompt expects Daily Mission JSON
        if '"mission_title"' in prompt and '"reward_points"' in prompt:
            return self._generate_mission_json(prompt)

        # 3. Detect if prompt expects Mermaid mindmap
        if "Create a Mermaid.js mindmap" in prompt:
            return self._generate_mindmap(prompt)

        # 4. Standard Q&A RAG response grounded in Context
        context = self._extract_section(prompt, "Context:", "Question:")
        question = self._extract_section(prompt, "Question:", "Answer:")
        if not context:
            context = self._extract_section(prompt, "NCERT Context:", "Extracted Problem:")

        if not context:
            return (
                "I found your question, but no matching NCERT textbook context was available. "
                "Try selecting a specific subject or chapter from the Library, or configure an LLM API key "
                "(OPENROUTER_API_KEY, GOOGLE_API_KEY, or OLLAMA_MODEL) in `.env` for full generative tutoring."
            )

        # Pick the most relevant sentences from context
        sentences = [
            s.strip()
            for s in re.split(r"(?<=[.!?])\s+", context.replace("---", " "))
            if len(s.strip()) > 30
        ]
        q_words = set(re.findall(r"[a-zA-Z]{3,}", question.lower()))
        scored = []
        for s in sentences[:40]:
            s_words = set(re.findall(r"[a-zA-Z]{3,}", s.lower()))
            overlap = len(q_words & s_words)
            scored.append((overlap, s))
        scored.sort(key=lambda x: x[0], reverse=True)

        top_sentences = [s for _, s in scored[:5]] if scored else sentences[:4]
        summary = "\n\n".join(f"- {s}" for s in top_sentences)

        return (
            f"### NCERT Textbook Explanation\n\n"
            f"Based on the retrieved NCERT curriculum passages"
            f"{f' for **\"{question.strip()}\"**' if question.strip() else ''}:\n\n"
            f"{summary}\n\n"
            f"> *Note: Running in Local Extractive Mode. Add `OPENROUTER_API_KEY`, `GOOGLE_API_KEY`, or `OLLAMA_MODEL` in `.env` for full conversational AI tutoring.*"
        )

    def _extract_section(self, text: str, start_marker: str, end_marker: str) -> str:
        if start_marker not in text:
            return ""
        part = text.split(start_marker, 1)[1]
        if end_marker and end_marker in part:
            part = part.split(end_marker, 1)[0]
        return part.strip()

    def _generate_assessment_json(self, prompt: str) -> str:
        context = self._extract_section(prompt, "Context:", "Output strictly in JSON")
        raw_sentences = re.split(r"(?<=[.!?])\s+", context.replace("---", " "))
        sentences = []
        for raw in raw_sentences:
            s = re.sub(r"\s+", " ", raw).strip()
            s = re.sub(r"^(•\s*|\d+\.\s*)", "", s)
            if (
                50 <= len(s) <= 130
                and s[0].isupper()
                and not re.search(
                    r"(Activity\s+\d|Figure\s+\d|Table\s+\d|CHAPTER|CAUTION|eyeglasses|teacher's assistance|sandpaper|Let us|Do not|Take a few|Rubbing|Wear\s+suitable|keep(?:ing)?\s+it\s+away)",
                    s,
                    re.IGNORECASE,
                )
            ):
                sentences.append(s)

        if not sentences:
            sentences = [
                "A chemical equation represents a chemical reaction using symbols and formulae.",
                "In a chemical reaction, reactants are written on the left-hand side and products on the right-hand side.",
                "Mass can neither be created nor destroyed in a chemical reaction.",
                "Understanding core NCERT principles helps apply concepts to real-world problems."
            ]

        flashcards = []
        for idx, s in enumerate(sentences[:5]):
            words = [w for w in re.findall(r"[A-Za-z]{5,}", s)]
            key_term = words[0] if words else f"Concept {idx + 1}"
            flashcards.append({
                "q": f"Explain the key NCERT concept related to: {key_term}",
                "a": s
            })

        quiz = []
        for idx, s in enumerate(sentences[:3]):
            others = [o for i, o in enumerate(sentences[:5]) if i != idx]
            distractors = (others + [
                "Energy is always destroyed during a physical or chemical change.",
                "Only gases can participate as reactants in chemical processes.",
                "This principle applies exclusively outside the NCERT curriculum."
            ])[:3]
            options = [s] + distractors
            # Deterministic rotation so the correct answer varies across A/B/C/D
            shift = (idx + len(s)) % len(options)
            options = options[shift:] + options[:shift]
            quiz.append({
                "q": "Which of the following statements is directly supported by this NCERT chapter?",
                "options": options,
                "correct": s,
                "why": f"The textbook states: \"{s}\"",
                "hint": "Look for the statement that matches the core concept explained on the page."
            })

        return json.dumps({
            "topic": "NCERT Chapter Review",
            "flashcards": flashcards,
            "quiz": quiz
        })

    def _generate_mission_json(self, prompt: str) -> str:
        target_subject = "Science"
        try:
            if "Subject Mastery:" in prompt:
                line = prompt.split("Subject Mastery:", 1)[1].splitlines()[0].strip()
                mastery = json.loads(line)
                if isinstance(mastery, dict) and mastery:
                    target_subject = min(mastery, key=lambda k: mastery[k])
        except Exception:
            pass

        return json.dumps({
            "mission_title": f"Master {target_subject} Fundamentals",
            "description": f"Open {target_subject} in the Library, ask 2 concept questions in AI Solver, and complete a quick diagnostic quiz.",
            "target_subject": target_subject,
            "reward_points": 50
        })

    def _generate_mindmap(self, prompt: str) -> str:
        topic = "NCERT Concept"
        if "Create a Mermaid.js mindmap for:" in prompt:
            topic = prompt.split("Create a Mermaid.js mindmap for:", 1)[1].splitlines()[0].strip().rstrip(".")
        topic_clean = re.sub(r'["()\[\]:]', '', topic)[:40] or "NCERT Topic"

        context = self._extract_section(prompt, "Context to use:", "")
        words = re.findall(r"\b[A-Z][a-zA-Z]{4,}\b", context)
        unique_terms = []
        for w in words:
            if w not in unique_terms and w.lower() not in {"chapter", "figure", "table", "activity", "ncert"}:
                unique_terms.append(w)
            if len(unique_terms) >= 6:
                break

        if not unique_terms:
            unique_terms = ["Core Definition", "Key Principles", "Examples", "Applications", "Summary"]

        lines = ["mindmap", f'  root(("{topic_clean}"))']
        for term in unique_terms[:4]:
            lines.append(f"    {term}")
            lines.append("      Key Concept")
            lines.append("      NCERT Example")
        return "\n".join(lines)


class RAGPipeline:
    def __init__(self):
        load_dotenv()
        self.vector_store = VectorStoreManager()
        self.llms = []

        openrouter_key = os.getenv("OPENROUTER_API_KEY")
        if openrouter_key:
            try:
                from src.rag.openrouter_llm import OpenRouterLLM
                self.llms.append(OpenRouterLLM(model_name="qwen/qwen3-4b:free"))
                print("OpenRouter (qwen/qwen3-4b:free) added to pipeline.")
            except Exception as e:
                print(f"Could not initialize OpenRouterLLM: {e}")

        ollama_model = os.getenv("OLLAMA_MODEL")
        if ollama_model:
            try:
                from src.rag.ollama_llm import OllamaLLM
                self.llms.append(OllamaLLM(model_name=ollama_model))
                print(f"Ollama ({ollama_model}) added to pipeline.")
            except Exception as e:
                print(f"Could not initialize OllamaLLM: {e}")

        google_api_key = os.getenv("GOOGLE_API_KEY")
        if google_api_key:
            try:
                from src.rag.gemini_llm import GeminiLLM
                self.llms.append(GeminiLLM())
                print("Gemini API added to pipeline.")
            except Exception as e:
                print(f"Could not initialize GeminiLLM: {e}")

        if os.path.exists("models/llm_ov/openvino_model.xml"):
            try:
                from src.rag.local_llm import LocalLLM
                self.llms.append(LocalLLM())
                print("Local OpenVINO LLM added as fallback.")
            except Exception as e:
                print(f"Could not initialize local LLM: {e}")

        try:
            from src.rag.cli_bridge_llm import CLIBridgeLLM
            cli_bridge = CLIBridgeLLM()
            if cli_bridge.is_available():
                self.llms.append(cli_bridge)
                print(f"CLIBridgeLLM ({cli_bridge.provider}) added to pipeline.")
        except Exception as e:
            print(f"Could not initialize CLIBridgeLLM: {e}")

        self.llms.append(ExtractiveFallbackLLM())
        print("ExtractiveFallbackLLM added as guaranteed offline fallback.")

    def generate_text(
        self,
        prompt,
        user_openrouter_key: str | None = None,
        user_gemini_key: str | None = None,
        user_model: str | None = None,
    ):
        """
        Helper to generate text using per-user connected AI credentials first,
        then falling back to server-configured LLMs and ExtractiveFallbackLLM.
        """
        if user_openrouter_key:
            try:
                from src.rag.openrouter_llm import OpenRouterLLM
                model = user_model or "qwen/qwen3-4b:free"
                llm = OpenRouterLLM(model_name=model, api_key=user_openrouter_key)
                response = llm.generate(prompt)
                print("Text generated using User OpenRouter OAuth.")
                return response
            except Exception as e:
                print(f"User OpenRouter OAuth failed: {e}. Falling back...")

        if user_gemini_key:
            try:
                import requests
                gemini_model = user_model if (user_model and "gemini" in user_model.lower()) else "gemini-2.0-flash"
                resp = requests.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent",
                    params={"key": user_gemini_key},
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                    timeout=45,
                )
                resp.raise_for_status()
                data = resp.json()
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text")
                )
                if text:
                    print("Text generated using User Gemini Key.")
                    return text
            except Exception as e:
                print(f"User Gemini failed: {e}. Falling back...")

        for llm in self.llms:
            try:
                response = llm.generate(prompt)
                print(f"Text generated using {llm.__class__.__name__}.")
                return response
            except Exception as e:
                print(f"Provider {llm.__class__.__name__} failed: {e}. Trying fallback...")
                continue
        return "I am sorry, but all my AI brains are currently offline."

    def generate_response(
        self,
        query,
        grade=None,
        subject=None,
        filename=None,
        user_openrouter_key: str | None = None,
        user_gemini_key: str | None = None,
        user_model: str | None = None,
    ):
        """
        Full RAG flow: Retrieve -> Augment -> Generate
        """
        try:
            lang = langdetect.detect(query)
        except Exception:
            lang = "en"

        filters = {}
        if filename:
            filters["filename"] = filename

        print(f"Querying Knowledge Base: '{query}'...")
        subject_grade_namespace = None
        if subject and grade:
            subject_grade_namespace = f"{subject}_{grade}".replace(" ", "_")

        docs = self.vector_store.search(
            query,
            namespace=subject_grade_namespace,
            k=3,
            filter=filters if filters else None
        )
        print(f"Found {len(docs)} relevant context blocks.")

        if not docs:
            return {
                "answer": "I am sorry, but I don't have information about that in my NCERT knowledge base.",
                "citations": []
            }

        context = "\n---\n".join([doc.page_content for doc in docs])
        prompt = self._build_prompt(query, context, lang)

        print("Brain is thinking (Generating response)...")
        response_text = self.generate_text(
            prompt,
            user_openrouter_key=user_openrouter_key,
            user_gemini_key=user_gemini_key,
            user_model=user_model,
        )
        print("Response generated.")

        citations = []
        for doc in docs:
            citations.append({
                "source": doc.metadata.get("filename", "Unknown"),
                "chapter_id": doc.metadata.get("chapter_id"),
                "page": doc.metadata.get("page", "?"),
                "grade": doc.metadata.get("grade", "?"),
                "subject": doc.metadata.get("subject", "?")
            })

        return {
            "answer": response_text,
            "citations": citations,
            "detected_language": lang
        }

    def _build_prompt(self, query, context, lang):
        lang_map = {
            "hi": "Hindi",
            "ta": "Tamil",
            "te": "Telugu",
            "kn": "Kannada",
            "ml": "Malayalam",
            "bn": "Bengali",
            "mr": "Marathi",
            "gu": "Gujarati",
            "pa": "Punjabi"
        }

        target_lang = lang_map.get(lang, "the same language as the question")

        return f"""You are an elite academic assistant specializing in the NCERT curriculum. 
Answer the student's question using ONLY the provided context. 

RULES:
1. Ground your answer strictly in the provided NCERT context.
2. Provide a clear, step-by-step explanation suitable for a student.
3. If the answer is not in the context, say "I don't have this specific information in the current NCERT context."
4. CRITICAL: You MUST respond in {target_lang}.

Context:
{context}

Question: {query}
Answer:"""
