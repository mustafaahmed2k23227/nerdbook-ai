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
from models import User, Document, QuizResult
from collections import Counter
from datetime import datetime, date
from ai_service import generate_study_plan
from dry_run_service import parse_and_trace

router = APIRouter(prefix="/pdf", tags=["pdf"])

class ChatRequest(BaseModel):
    question: str



class PlannerRequest(BaseModel):
    hours_per_day: int = Field(gt=0, le=12) # Must be between 1 and 12
    deadline_date: str # Format: YYYY-MM-DD
    weak_topics: List[str] # Passed from the frontend after calling /analytics/weak-topics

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

@router.get("/analytics/weak-topics")
async def get_weak_topics(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Fetch all quiz results for this user
    result = await db.execute(
        select(QuizResult).where(QuizResult.user_id == current_user.id)
    )
    quiz_results = result.scalars().all()

    if not quiz_results:
        return {
            "message": "No quizzes taken yet.",
            "weak_topics": []
        }

    # 2. Extract and count all weak topics
    all_weak_topics = []
    for qr in quiz_results:
        if qr.weak_topics:
            # Split the comma-separated string into a list
            topics = qr.weak_topics.split(",")
            # Clean up whitespace and add to our master list
            all_weak_topics.extend([t.strip() for t in topics if t.strip()])

    # 3. Count frequencies using Counter
    topic_counts = Counter(all_weak_topics)

    # 4. Format the response (sorted from most frequent to least)
    formatted_topics = [
        {"topic": topic, "times_failed": count} 
        for topic, count in topic_counts.most_common()
    ]

    return {
        "message": "Weak topics analyzed successfully.",
        "total_quizzes_taken": len(quiz_results),
        "weak_topics": formatted_topics
    }


@router.get("/analytics/summary")
async def get_analytics_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Fetch all quiz results for the user (newest first)
    result = await db.execute(
        select(QuizResult)
        .where(QuizResult.user_id == current_user.id)
        .order_by(QuizResult.created_at.asc())
    )
    quiz_results = result.scalars().all()

    if not quiz_results:
        return {
            "total_quizzes": 0,
            "average_score_percentage": 0,
            "recent_scores": []
        }

    # 2. Calculate stats
    total_quizzes = len(quiz_results)
    total_correct = sum(qr.score for qr in quiz_results)
    total_questions = sum(qr.total_questions for qr in quiz_results)
    
    average_percentage = (total_correct / total_questions * 100) if total_questions > 0 else 0

    # 3. Format recent scores for a chart (last 10 quizzes)
    recent_scores = []
    for qr in quiz_results[-10:]: # Get the last 10
        percentage = (qr.score / qr.total_questions * 100) if qr.total_questions > 0 else 0
        recent_scores.append({
            "date": qr.created_at.strftime("%Y-%m-%d"),
            "document_id": qr.document_id,
            "score": f"{qr.score}/{qr.total_questions}",
            "percentage": round(percentage, 1)
        })

    return {
        "total_quizzes": total_quizzes,
        "average_score_percentage": round(average_percentage, 1),
        "recent_scores": recent_scores
    }


@router.post("/planner/generate")
async def create_study_plan(
    request: PlannerRequest,
    current_user: User = Depends(get_current_user),
):
    # 1. Validate the date
    try:
        deadline = datetime.strptime(request.deadline_date, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")

    today = date.today()
    if deadline <= today:
        raise HTTPException(status_code=400, detail="Deadline must be in the future.")

    # 2. If no weak topics, tell them to take a quiz first
    if not request.weak_topics:
        return {
            "message": "No weak topics provided. Take a quiz first to identify what to study!",
            "plan": []
        }

    # 3. Generate the plan using AI
    try:
        plan = await generate_study_plan(
            weak_topics=request.weak_topics,
            hours_per_day=request.hours_per_day,
            deadline=request.deadline_date,
            today=today.isoformat()
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI error: {str(e)}")

    return {
        "message": "Study plan generated successfully.",
        "total_days_until_deadline": (deadline - today).days,
        "plan": plan
    }

class DryRunRequest(BaseModel):
    code: str

@router.post("/dryrun/execute")
async def execute_dry_run(request: DryRunRequest):
    # Notice: No database or current_user dependency here, so anyone can use it
    if not request.code.strip():
        raise HTTPException(status_code=400, detail="Code cannot be empty")
        
    trace = parse_and_trace(request.code)
    
    if not trace:
        return {
            "message": "No executable statements found.",
            "trace": []
        }
        
    return {
        "message": "Dry run generated successfully.",
        "total_steps": len(trace),
        "trace": trace
    }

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


class QuizSubmission(BaseModel):
    questions: List[QuizQuestion]
    user_answers: List[int] # A list of indices (0-3) the user selected

class QuizResultResponse(BaseModel):
    score: int
    total_questions: int
    weak_topics: List[str]
    message: str

@router.post("/{doc_id}/quiz/submit", response_model=QuizResultResponse)
async def submit_quiz(
    doc_id: int,
    submission: QuizSubmission,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Verify document ownership
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        )
    )
    doc = result.scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")

    # 2. Validate input lengths match
    if len(submission.questions) != len(submission.user_answers):
        raise HTTPException(
            status_code=400, 
            detail="Number of answers does not match number of questions."
        )

    # 3. Calculate Score and find Weak Topics
    score = 0
    weak_topics_set = set()
    
    for i, question in enumerate(submission.questions):
        user_answer = submission.user_answers[i]
        
        if user_answer == question.correct_option_index:
            score += 1
        else:
            # If they got it wrong, add the topic to the weak list
            weak_topics_set.add(question.topic)

    # 4. Prepare data for database
    total_questions = len(submission.questions)
    weak_topics_list = list(weak_topics_set)
    weak_topics_str = ",".join(weak_topics_list) if weak_topics_list else ""

    # 5. Save to Database
    quiz_result = QuizResult(
        user_id=current_user.id,
        document_id=doc.id,
        score=score,
        total_questions=total_questions,
        weak_topics=weak_topics_str
    )
    db.add(quiz_result)
    await db.commit()

    # 6. Return the result
    return {
        "score": score,
        "total_questions": total_questions,
        "weak_topics": weak_topics_list,
        "message": "Quiz submitted successfully."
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




