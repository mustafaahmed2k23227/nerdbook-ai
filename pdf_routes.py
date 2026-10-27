import os
import uuid
import aiofiles
import fitz  # PyMuPDF
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_db
from deps import get_current_user
from models import User, Document
from ai_service import generate_summary
from ai_service import generate_summary, generate_explanation
from rag_service import index_document
from pydantic import BaseModel
from rag_service import retrieve_chunks
from ai_service import generate_chat_response
from pydantic import BaseModel, Field
from typing import List
from ai_service import generate_quiz

router = APIRouter(prefix="/pdf", tags=["pdf"])

class ChatRequest(BaseModel):
    question: str

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
MAX_SIZE = 50 * 1024 * 1024  # 50 MB per SRS


def extract_text_from_pdf(file_path: str) -> str:
    doc = fitz.open(file_path)
    pages = []
    for page in doc:
        text = page.get_text()
        if text.strip():
            pages.append(text.strip())
    doc.close()
    return "\n\n".join(pages)


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_pdf(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Validate file type
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    # 2. Save with a unique name (never trust the client's filename)
    safe_name = f"{uuid.uuid4().hex}.pdf"
    file_path = os.path.join(UPLOAD_DIR, safe_name)

    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds 50 MB limit")

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    # 3. Extract text
    try:
        extracted = extract_text_from_pdf(file_path)
    except Exception as e:
        os.remove(file_path)  # clean up on failure
        raise HTTPException(status_code=422, detail=f"Could not parse PDF: {e}")

    # 4. Save metadata to DB
    doc = Document(
        user_id=current_user.id,
        filename=file.filename,
        file_path=file_path,
        extracted_text=extracted,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    

# ... inside upload_pdf, after await db.refresh(doc):

    # Index for RAG (best-effort; don't fail upload if indexing fails)
    try:
        chunk_count = index_document(doc.id, extracted)
    except Exception as e:
        print(f"RAG indexing failed for doc {doc.id}: {e}")
        chunk_count = 0

    return {
        "id": doc.id,
        "filename": doc.filename,
        "characters_extracted": len(extracted),
        "chunks_indexed": chunk_count,
        "message": "PDF uploaded and processed",
    }

    return {
        "id": doc.id,
        "filename": doc.filename,
        "characters_extracted": len(extracted),
        "message": "PDF uploaded and processed",
    }


@router.get("/list")
async def list_documents(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Document)
        .where(Document.user_id == current_user.id)
        .order_by(Document.created_at.desc())
    )
    docs = result.scalars().all()

    return [
        {
            "id": d.id,
            "filename": d.filename,
            "created_at": d.created_at,
            "has_text": bool(d.extracted_text and d.extracted_text.strip()),
        }
        for d in docs
    ]


@router.get("/{doc_id}")
async def get_document(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()

    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")

    return {
        "id": doc.id,
        "filename": doc.filename,
        "created_at": doc.created_at,
        "character_count": len(doc.extracted_text or ""),
        "preview": (doc.extracted_text or "")[:500],
    }



@router.get("/{doc_id}/summary")
async def get_summary(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()

    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")

    if not doc.extracted_text or not doc.extracted_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No text available. The PDF may be scanned or empty.",
        )

    try:
        summary = await generate_summary(doc.extracted_text)
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"AI service error: {str(e)}",
        )

    return {
        "document_id": doc.id,
        "filename": doc.filename,
        "summary": summary,
    }




@router.get("/{doc_id}/explain")
async def explain_document(
    doc_id: int,
    lang: str = "en",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Validate language early
    if lang not in ("en", "ur"):
        raise HTTPException(
            status_code=400,
            detail="lang must be 'en' or 'ur'",
        )

    # 2. Load document with ownership check
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()

    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")

    if not doc.extracted_text or not doc.extracted_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No text available. The PDF may be scanned or empty.",
        )

    # 3. Call the AI
    try:
        explanation = await generate_explanation(doc.extracted_text, lang)
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"AI service error: {str(e)}",
        )

    return {
        "document_id": doc.id,
        "filename": doc.filename,
        "language": lang,
        "explanation": explanation,
    }


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()

    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")

    # Delete the physical file first
    if os.path.exists(doc.file_path):
        os.remove(doc.file_path)

    # Then delete the database row
    await db.delete(doc)
    await db.commit()

    return None



@router.post("/{doc_id}/chat")
async def chat_with_pdf(
    doc_id: int,
    request: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Verify ownership
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()

    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")

    # 2. Retrieve relevant chunks
    chunks = retrieve_chunks(doc_id, request.question, top_k=4)

    if not chunks:
        raise HTTPException(
            status_code=404,
            detail="No relevant text found. The document may not be indexed yet.",
        )

    # 3. Combine chunks into a single context string
    context = "\n\n---\n\n".join(chunks)

    # 4. Generate answer
    try:
        answer = await generate_chat_response(context, request.question)
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"AI service error: {str(e)}",
        )

    # 5. Return answer and sources (good for UI transparency)
    return {
        "document_id": doc.id,
        "question": request.question,
        "answer": answer,
        "sources_used": len(chunks),
    }



class QuizQuestion(BaseModel):
    question: str
    options: List[str] = Field(min_length=4, max_length=4)
    correct_option_index: int = Field(ge=0, le=3)
    topic: str

class QuizGenerationResponse(BaseModel):
    questions: List[QuizQuestion]




@router.post("/{doc_id}/quiz/generate", response_model=QuizGenerationResponse)
async def generate_quiz_endpoint(
    doc_id: int,
    num_questions: int = 5,
    difficulty: str = "medium",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Verify ownership
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()

    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")

    if not doc.extracted_text or not doc.extracted_text.strip():
        raise HTTPException(status_code=422, detail="No text available.")

    # 2. Generate quiz
    try:
        questions = await generate_quiz(doc.extracted_text, num_questions, difficulty)
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"AI failed to generate quiz: {str(e)}",
        )

    if not questions:
        raise HTTPException(
            status_code=502, 
            detail="AI returned an invalid format. Please try again."
        )

    return {"questions": questions}