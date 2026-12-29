import os
import json
import threading
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from dotenv import load_dotenv


def _normalize_subject(subject: str, filename: str = "") -> str:
    fname = (filename or "").lower()
    if "jess1" in fname or subject == "Social1":
        return "Geography"
    if "jess2" in fname or "Social-Economics" in subject:
        return "Economics"
    if "jess4" in fname or "Social-Politics" in subject:
        return "Politics"
    if "jess3" in fname:
        return "History"
    return subject or "General"


class VectorStoreManager:
    def __init__(self, index_name=None, embedding_model="paraphrase-multilingual-MiniLM-L12-v2", processed_dir="data/processed"):
        load_dotenv()
        self.index_name = index_name or os.getenv("PINECONE_INDEX_NAME") or "ncert-all"
        self.api_key = os.getenv("PINECONE_API_KEY")
        self.processed_dir = processed_dir
        self._lock = threading.RLock()
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=100,
            separators=["\n\n", "\n", ".", " ", ""]
        )
        self.vector_db = None
        self.use_pinecone = bool(self.api_key and self.api_key != "your_api_key_here")

        # Local fallback state
        self.local_docs: list[Document] = []
        self.local_namespaces: list[str] = []
        self.vectorizer: TfidfVectorizer | None = None
        self.tfidf_matrix = None

        if self.use_pinecone:
            self._init_pinecone(embedding_model)
        else:
            print("PINECONE_API_KEY not configured. Initializing Local TF-IDF Vector Store...")
            self._build_local_index(self.processed_dir)

    def _init_pinecone(self, embedding_model: str):
        from pinecone import Pinecone, ServerlessSpec
        from langchain_huggingface import HuggingFaceEmbeddings

        self.pc = Pinecone(api_key=self.api_key)
        self.embeddings = HuggingFaceEmbeddings(model_name=embedding_model)
        target_dimension = 384

        try:
            indexes = self.pc.list_indexes()
            existing_index_names = [idx.name for idx in indexes]

            if self.index_name in existing_index_names:
                desc = self.pc.describe_index(self.index_name)
                if desc.dimension != target_dimension:
                    print(f"Dimension mismatch (Index: {desc.dimension}, Model: {target_dimension}). Re-creating index...")
                    self.pc.delete_index(self.index_name)
                    existing_index_names.remove(self.index_name)

            if self.index_name not in existing_index_names:
                print(f"Creating Pinecone index: {self.index_name} with dimension {target_dimension}")
                self.pc.create_index(
                    name=self.index_name,
                    dimension=target_dimension,
                    metric="cosine",
                    spec=ServerlessSpec(cloud="aws", region="us-east-1")
                )
        except Exception as e:
            print(f"Warning/Error checking Pinecone index: {e}")

        print(f"Vector Store Manager initialized with Pinecone index: {self.index_name}")

    def _build_local_index(self, processed_dir="data/processed"):
        new_docs: list[Document] = []
        new_namespaces: list[str] = []

        if not os.path.exists(processed_dir):
            print(f"Processed directory '{processed_dir}' not found.")
            return

        for file in sorted(os.listdir(processed_dir)):
            if not file.endswith(".json"):
                continue
            file_path = os.path.join(processed_dir, file)
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    raw_head = f.read(100)
                    if raw_head.startswith("version https://git-lfs.github.com"):
                        continue
                    f.seek(0)
                    data = json.load(f)

                metadata = data.get("metadata", {})
                raw_subject = metadata.get("subject", "General")
                filename_base = metadata.get("filename", file)
                subject = _normalize_subject(raw_subject, filename_base)
                grade = str(metadata.get("grade", "10"))
                namespace = f"{subject}_{grade}".replace(" ", "_")

                documents = []
                for page in data.get("pages", []):
                    content = (page.get("content") or "").strip()
                    if not content:
                        continue
                    doc_metadata = dict(metadata)
                    doc_metadata["subject"] = subject
                    doc_metadata["grade"] = grade
                    doc_metadata["chapter_id"] = file
                    doc_metadata["page"] = page.get("page_number", "?")
                    doc_metadata["extraction_type"] = page.get("type", "text")
                    documents.append(Document(page_content=content, metadata=doc_metadata))

                if not documents:
                    continue

                chunks = self.text_splitter.split_documents(documents)
                for chunk in chunks:
                    new_docs.append(chunk)
                    new_namespaces.append(namespace)
            except Exception as e:
                print(f"Warning: Skipping {file} during local index build: {e}")

        new_vectorizer = None
        new_matrix = None
        if new_docs:
            corpus = [doc.page_content for doc in new_docs]
            new_vectorizer = TfidfVectorizer(stop_words="english", max_features=50000, ngram_range=(1, 2))
            new_matrix = new_vectorizer.fit_transform(corpus)

        with self._lock:
            self.local_docs = new_docs
            self.local_namespaces = new_namespaces
            self.vectorizer = new_vectorizer
            self.tfidf_matrix = new_matrix

        if new_docs:
            print(f"Local Vector Store ready: {len(new_docs)} chunks indexed across {len(set(new_namespaces))} namespaces.")
        else:
            print("Local Vector Store initialized with 0 chunks (no processed JSONs found yet).")

    def index_processed_files(self, processed_dir="data/processed"):
        """
        Loads processed JSON files and indexes them into namespaces based on subject and grade.
        """
        if not self.use_pinecone:
            self._build_local_index(processed_dir)
            return

        from langchain_pinecone import PineconeVectorStore

        print(f"Index name: {self.index_name}")
        for file in os.listdir(processed_dir):
            if file.endswith(".json"):
                file_path = os.path.join(processed_dir, file)
                print(f"\nProcessing file: {file}")
                try:
                    with open(file_path, "r", encoding="utf-8") as f:
                        data = json.load(f)
                        metadata = data["metadata"]
                        subject = _normalize_subject(metadata.get("subject", "General"), metadata.get("filename", file))
                        grade = metadata.get("grade", "General")
                        namespace = f"{subject}_{grade}".replace(" ", "_")

                        documents = []
                        for page in data["pages"]:
                            doc_metadata = metadata.copy()
                            doc_metadata["subject"] = subject
                            doc_metadata["page"] = page["page_number"]
                            doc_metadata["extraction_type"] = page["type"]

                            doc = Document(
                                page_content=page["content"],
                                metadata=doc_metadata
                            )
                            documents.append(doc)

                        if not documents:
                            continue

                        chunks = self.text_splitter.split_documents(documents)
                        if not chunks:
                            continue

                        PineconeVectorStore.from_documents(
                            documents=chunks,
                            embedding=self.embeddings,
                            index_name=self.index_name,
                            namespace=namespace
                        )
                        print(f"  Successfully upserted {len(chunks)} chunks.")
                except Exception as e:
                    print(f"  ERROR processing {file}: {e}")

    def search(self, query, namespace=None, k=3, filter=None):
        """
        Search for relevant chunks. If namespace is None, search across all available namespaces.
        """
        if not self.use_pinecone:
            return self._local_search(query, namespace=namespace, k=k, filter=filter)

        from langchain_pinecone import PineconeVectorStore

        if namespace:
            self.vector_db = PineconeVectorStore(
                index_name=self.index_name,
                embedding=self.embeddings,
                namespace=namespace
            )
            return self.vector_db.similarity_search(query, k=k, filter=filter)
        else:
            try:
                index = self.pc.Index(self.index_name)
                stats = index.describe_index_stats()
                namespaces = list(stats.namespaces.keys())

                all_results = []
                for ns in namespaces:
                    vdb = PineconeVectorStore(
                        index_name=self.index_name,
                        embedding=self.embeddings,
                        namespace=ns
                    )
                    results = vdb.similarity_search_with_score(query, k=k, filter=filter)
                    for doc, score in results:
                        all_results.append((doc, score))

                all_results.sort(key=lambda x: x[1], reverse=True)
                return [doc for doc, score in all_results[:k]]
            except Exception as e:
                print(f"Error in global search: {e}")
                return []

    def _local_search(self, query, namespace=None, k=3, filter=None):
        if not self.local_docs or self.vectorizer is None or self.tfidf_matrix is None:
            return []

        candidate_indices = []
        for idx, (doc, ns) in enumerate(zip(self.local_docs, self.local_namespaces)):
            if namespace and ns.lower() != namespace.lower():
                continue
            if filter:
                match = True
                for fk, fv in filter.items():
                    if fv and doc.metadata.get(fk) != fv:
                        match = False
                        break
                if not match:
                    continue
            candidate_indices.append(idx)

        # If strict namespace/filter yielded nothing, relax namespace if filter is set or vice versa
        if not candidate_indices and filter and filter.get("filename"):
            fname = filter["filename"]
            candidate_indices = [
                idx for idx, doc in enumerate(self.local_docs)
                if doc.metadata.get("filename") == fname
            ]

        if not candidate_indices:
            candidate_indices = list(range(len(self.local_docs)))

        query_vec = self.vectorizer.transform([query or "NCERT"])
        sub_matrix = self.tfidf_matrix[candidate_indices]
        scores = cosine_similarity(query_vec, sub_matrix).flatten()

        top_local_positions = np.argsort(scores)[::-1][:k]
        results = []
        for pos in top_local_positions:
            doc = self.local_docs[candidate_indices[pos]]
            results.append(doc)
        return results
