import os
import uuid
import chromadb
from chromadb.config import Settings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()

# Groq client (reused from ai_service.py pattern)
groq_client = AsyncOpenAI(
    api_key=os.getenv("GROQ_API_KEY"),
    base_url="https://api.groq.com/openai/v1",
)

# Persistent ChromaDB stored on disk
CHROMA_DIR = "./chroma_store"
chroma_client = chromadb.PersistentClient(path=CHROMA_DIR)

# Text splitter: 800 chars per chunk, 150 overlap
splitter = RecursiveCharacterTextSplitter(
    chunk_size=800,
    chunk_overlap=150,
    separators=["\n\n", "\n", ". ", " ", ""],
)


def chunk_text(text: str) -> list[str]:
    """Split long text into overlapping chunks."""
    return splitter.split_text(text)

from sentence_transformers import SentenceTransformer

embedder = SentenceTransformer("all-MiniLM-L6-v2")

def embed_texts(texts: list[str]) -> list[list[float]]:
    return embedder.encode(texts, convert_to_numpy=True).tolist()


def get_collection_name(document_id: int) -> str:
    """One Chroma collection per document."""
    return f"doc_{document_id}"


def index_document(document_id: int, text: str) -> int:
    """
    Chunk the text, embed it, and store it in a Chroma collection.
    Returns the number of chunks stored.
    """
    # Delete old collection if re-indexing
    try:
        chroma_client.delete_collection(get_collection_name(document_id))
    except Exception:
        pass

    collection = chroma_client.create_collection(
        name=get_collection_name(document_id),
        metadata={"hnsw:space": "cosine"},
    )

    chunks = chunk_text(text)
    if not chunks:
        return 0

    ids = [f"{document_id}_{uuid.uuid4().hex[:8]}" for _ in chunks]
    metadatas = [{"document_id": document_id, "chunk_index": i} for i in range(len(chunks))]

    collection.add(documents=chunks, ids=ids, metadatas=metadatas)
    return len(chunks)


def retrieve_chunks(document_id: int, query: str, top_k: int = 4) -> list[str]:
    """
    Find the chunks most similar to the query.
    Returns a list of chunk texts.
    """
    try:
        collection = chroma_client.get_collection(get_collection_name(document_id))
    except Exception:
        return []

    results = collection.query(query_texts=[query], n_results=top_k)
    if not results["documents"] or not results["documents"][0]:
        return []

    return results["documents"][0]