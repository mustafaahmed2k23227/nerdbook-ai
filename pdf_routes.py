import os
import uuid
import aiofiles
import fitz  # PyMuPDF
import logging
from fastapi import Response
from fastapi import Query
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_db
from deps import get_current_user
from models import User, Document
from ai_service import generate_summary
from ai_service import generate_summary, generate_explanation
from rag_service import (
    index_document,
    chroma_client,
    get_collection_name
)
from pydantic import BaseModel
from rag_service import retrieve_chunks
from ai_service import generate_chat_response
from pydantic import BaseModel, Field
from typing import List
from ai_service import generate_quiz
from ai_service import generate_performance_insights
from models import User, Document, QuizResult
from collections import Counter
from datetime import datetime, date
from ai_service import generate_study_plan
from dry_run_service import parse_and_trace
from collections import Counter
from datetime import datetime, timedelta, timezone

logger = logging.getLogger(__name__)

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

# ============================================
# PERSONALIZED RECOMMENDATIONS
# ============================================

def generate_recommendations(analytics: dict):

    recommendations = []

    average_score = analytics["average_score"]

    weak_topics = analytics["weak_topics"]

    documents = analytics["documents"]

    history = analytics["performance_history"]

    study_streak = analytics["study_streak"]

    if average_score is None:
        return []

    # ========================================
    # 1. Weakest topic recommendation
    # ========================================

    if weak_topics:

        weakest_topic = weak_topics[0]

        topic_name = weakest_topic["topic"]

        missed_count = weakest_topic["count"]

        recommendations.append({
            "type": "topic",

            "title": f"Focus on {topic_name}",

            "description": (
                f"You recorded {missed_count} "
                f"mistake{'s' if missed_count != 1 else ''} "
                "on this topic. Review its key concepts "
                "before your next quiz."
            ),

            "priority": "High"
            if missed_count >= 4
            else "Medium"
            if missed_count >= 2
            else "Low",

            "action": None,

            "document_id": None
        })

    # ========================================
    # 2. Lowest-scoring document
    # ========================================

    if documents:

        weakest_document = min(
            documents,
            key=lambda doc: doc["average_score"]
        )

        if weakest_document["average_score"] < 80:

            recommendations.append({
                "type": "document",

                "title": "Revisit this document",

                "description": (
                    f"Your average score in "
                    f"{weakest_document['name']} is "
                    f"{weakest_document['average_score']}%. "
                    "Review the explanations and "
                    "attempt another quiz."
                ),

                "priority": "High"
                if weakest_document["average_score"] < 40
                else "Medium",

                "action": "Open PDF",

                "document_id": weakest_document["id"]
            })

    # ========================================
    # 3. Recommended quiz difficulty
    # ========================================

    if average_score < 50:

        difficulty = "Easy"

        difficulty_message = (
            "Build a stronger understanding of "
            "fundamental concepts before moving "
            "to more difficult questions."
        )

    elif average_score < 80:

        difficulty = "Medium"

        difficulty_message = (
            "Challenge your understanding with "
            "questions that require deeper reasoning."
        )

    else:

        difficulty = "Hard"

        difficulty_message = (
            "Your performance supports trying "
            "more challenging questions."
        )

    recommendations.append({
        "type": "difficulty",

        "title": f"Try {difficulty} difficulty",

        "description": difficulty_message,

        "priority": "Suggested",

        "action": "My Documents",

        "document_id": None
    })

    # ========================================
    # 4. Next milestone
    # ========================================

    milestones = [
        40,
        50,
        60,
        70,
        80,
        90,
        100
    ]

    next_target = next(
        (
            milestone
            for milestone in milestones
            if milestone > average_score
        ),
        None
    )

    if next_target is not None:

        difference = round(
            next_target - average_score,
            1
        )

        recommendations.append({
            "type": "milestone",

            "title": f"Reach a {next_target}% average",

            "description": (
                f"Your current average is "
                f"{average_score}%. "
                f"Your next milestone is "
                f"{difference} percentage points away."
            ),

            "priority": "Goal",

            "action": None,

            "document_id": None
        })

    else:

        recommendations.append({
            "type": "milestone",

            "title": "Perfect average achieved",

            "description": (
                "Maintain your accuracy by practicing "
                "more advanced questions and "
                "exploring new topics."
            ),

            "priority": "Achieved",

            "action": None,

            "document_id": None
        })

    # ========================================
    # 5. Study consistency
    # ========================================

    if study_streak == 0:

        recommendations.append({
            "type": "consistency",

            "title": "Restart your study streak",

            "description": (
                "Complete a short quiz today to "
                "begin a new study streak."
            ),

            "priority": "Suggested",

            "action": "My Documents",

            "document_id": None
        })

    elif study_streak >= 3:

        recommendations.append({
            "type": "consistency",

            "title": "Maintain your study streak",

            "description": (
                f"You have a {study_streak}-day "
                "study streak. Keep practicing "
                "consistently."
            ),

            "priority": "Positive",

            "action": None,

            "document_id": None
        })

    # ========================================
    # 6. Recent performance trend
    # ========================================

    if len(history) >= 4:

        recent_average = (
            history[-1]["score"]
            + history[-2]["score"]
        ) / 2

        previous_average = (
            history[-3]["score"]
            + history[-4]["score"]
        ) / 2

        difference = round(
            recent_average - previous_average,
            1
        )

        if difference <= -10:

            recommendations.append({
                "type": "decline",

                "title": "Review recent mistakes",

                "description": (
                    "Your latest two quizzes averaged "
                    f"{abs(difference)} percentage points "
                    "below the preceding two. "
                    "Review those topics before "
                    "attempting harder questions."
                ),

                "priority": "High",

                "action": None,

                "document_id": None
            })

        elif difference >= 10:

            recommendations.append({
                "type": "progress",

                "title": "Encouraging recent progress",

                "description": (
                    "Your latest two quizzes averaged "
                    f"{difference} percentage points "
                    "higher than the preceding two. "
                    "Keep practicing to maintain this progress."
                ),

                "priority": "Positive",

                "action": None,

                "document_id": None
            })

    # Prioritize important recommendations
    priority_order = {
        "High": 0,
        "Medium": 1,
        "Goal": 2,
        "Suggested": 3,
        "Low": 4,
        "Positive": 5,
        "Achieved": 6
    }

    recommendations.sort(
        key=lambda item: priority_order.get(
            item["priority"],
            10
        )
    )

    return recommendations

# ============================================
# ADVANCED ANALYTICS CALCULATIONS
# ============================================

def build_overview(rows, today, days):

    start = (
        today - timedelta(days=days - 1)
        if days else None
    )

    previous_start = (
        start - timedelta(days=days)
        if days else None
    )

    history = []
    previous = []

    topics = Counter()
    counts = Counter()

    documents = {}

    # Pakistan Standard Time
    tz = timezone(timedelta(hours=5))

    for quiz, filename in rows:

        if quiz.total_questions <= 0:
            continue

        created = quiz.created_at

        if created.tzinfo is None:
            created = created.replace(
                tzinfo=timezone.utc
            )

        local = created.astimezone(tz)
        day = local.date()

        score = (
            100 * quiz.score / quiz.total_questions
        )

        if day > today:
            continue

        # Previous period comparison
        if start and day < start:

            if day >= previous_start:
                previous.append(score)

            continue

        # Daily activity
        counts[day] += 1

        # Weak topics
        topics.update(
            topic.strip()
            for topic in (quiz.weak_topics or "").split(",")
            if topic.strip()
        )

        # Document performance
        doc_id = (
            quiz.document_id
            if filename is not None
            else None
        )

        if doc_id is not None:

            doc = documents.setdefault(
                doc_id,
                {
                    "id": doc_id,
                    "name": filename,
                    "scores": []
                }
            )

            doc["scores"].append(score)

        # Quiz history
        history.append({
            "quiz_id": quiz.id,
            "quiz_number": len(history) + 1,
            "document_id": doc_id,
            "filename": filename or "Deleted document",
            "date": local.strftime("%d %b %Y"),
            "time": local.strftime("%H:%M"),
            "correct": quiz.score,
            "total": quiz.total_questions,
            "score": round(score, 1)
        })

    # Calculate scores without premature rounding
    scores = [
        100 * quiz["correct"] / quiz["total"]
        for quiz in history
    ]

    # Statistics helper
    def stats(values):

        return {
            "total_quizzes": len(values),

            "average_score": (
                round(sum(values) / len(values), 1)
                if values else None
            ),

            "best_score": (
                round(max(values), 1)
                if values else None
            )
        }

    # Calculate individual document statistics
    for doc in documents.values():

        doc.update(
            stats(doc.pop("scores"))
        )

    # Activity heatmap
    first = start or min(counts, default=today)

    activity = []

    longest = 0
    run = 0

    for i in range((today - first).days + 1):

        day = first + timedelta(days=i)

        run = run + 1 if counts[day] else 0

        longest = max(longest, run)

        activity.append({
            "date": day.isoformat(),
            "count": counts[day]
        })

    # Current study streak
    cursor = (
        today
        if counts[today]
        else today - timedelta(days=1)
    )

    streak = 0

    while counts[cursor]:

        streak += 1
        cursor -= timedelta(days=1)

    return {
        **stats(scores),

        "previous": stats(previous) if days else None,

        "study_streak": streak,

        "longest": longest,

        "active_days": len(counts),

        "activity": activity,

        "total_correct": sum(
            quiz["correct"] for quiz in history
        ),

        "total_questions": sum(
            quiz["total"] for quiz in history
        ),

        "performance_history": history,

        "documents": sorted(
            documents.values(),
            key=lambda doc: doc["average_score"]
        ),

        "weak_topics": [
            {
                "topic": topic,
                "count": count
            }
            for topic, count in topics.most_common()
        ]
    }


# ============================================
# ADVANCED ANALYTICS ENDPOINT
# ============================================

@router.get("/analytics/overview")
async def get_analytics_overview(
    days: int = Query(default=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    if days not in (0, 7, 30, 90):

        raise HTTPException(
            status_code=400,
            detail="Invalid date range."
        )

    local_tz = timezone(timedelta(hours=5))

    today = datetime.now(local_tz).date()

    # Fetch quiz results and document names
    query = (
        select(
            QuizResult,
            Document.filename
        )
        .outerjoin(
            Document,
            (QuizResult.document_id == Document.id)
            & (Document.user_id == current_user.id)
        )
        .where(
            QuizResult.user_id == current_user.id
        )
        .order_by(
            QuizResult.created_at.asc(),
            QuizResult.id.asc()
        )
    )

    # Fetch the current and previous periods
    if days:

        earliest_date = today - timedelta(
            days=(days * 2) - 1
        )

        earliest_datetime = datetime.combine(
            earliest_date,
            datetime.min.time(),
            tzinfo=local_tz
        )

        query = query.where(
            QuizResult.created_at >= earliest_datetime
        )

    result = await db.execute(query)

    rows = result.all()

    analytics = build_overview(
        rows,
        today,
        days
    )

    analytics["recommendations"] = (
        generate_recommendations(analytics)
    )

    return analytics

# ============================================
# GENERATE AI PERFORMANCE INSIGHTS
# ============================================

@router.post("/analytics/insights")
async def get_ai_performance_insights(
    days: int = Query(default=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    if days not in (0, 7, 30, 90):

        raise HTTPException(
            status_code=400,
            detail="Invalid date range."
        )

    # Reuse Phase 2 analytics calculations
    analytics = await get_analytics_overview(
        days=days,
        db=db,
        current_user=current_user
    )

    if analytics["total_quizzes"] == 0:

        raise HTTPException(
            status_code=400,
            detail=(
                "Complete at least one quiz "
                "before generating insights."
            )
        )

    history = analytics["performance_history"]

    # Send only relevant academic data to Groq
    ai_data = {
        "selected_period": (
            f"Last {days} days"
            if days else "All Time"
        ),

        "total_quizzes": analytics["total_quizzes"],

        "average_score": analytics["average_score"],

        "best_score": analytics["best_score"],

        "current_study_streak": (
            analytics["study_streak"]
        ),

        "longest_study_streak": (
            analytics["longest"]
        ),

        "active_days": analytics["active_days"],

        "correct_answers": analytics["total_correct"],

        "total_questions": (
            analytics["total_questions"]
        ),

        "target_score": 80,

        "recent_quizzes_oldest_first": [
            {
                "score": quiz["score"],
                "correct": quiz["correct"],
                "total": quiz["total"]
            }
            for quiz in history[-10:]
        ],

        "weak_topics": [
            {
                "topic": item["topic"][:150],
                "times_missed": item["count"]
            }
            for item in analytics["weak_topics"][:10]
        ],

        "previous_period": analytics["previous"]
    }

    try:

        insights = await generate_performance_insights(
            ai_data
        )

        return {
            "insights": insights,
            "generated_at": datetime.now(
                timezone.utc
            ).isoformat()
        }

    except Exception:

        logging.getLogger(__name__).exception(
            "Failed to generate performance insights."
        )

        raise HTTPException(
            status_code=503,
            detail=(
                "AI insights are temporarily unavailable. "
                "Please try again."
            )
        )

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

# ==========================================
# C++ DRY RUN REQUEST
# ==========================================

class DryRunRequest(BaseModel):

    code: str = Field(

        ...,

        min_length=1,

        max_length=12000

    )

    stdin: str = Field(

        default="",

        max_length=2048

    )


# ==========================================
# C++ DRY RUN EXECUTION
# ==========================================

@router.post("/dryrun/execute")
def execute_dry_run(

    request: DryRunRequest,

    current_user: User = Depends(
        get_current_user
    ),

):

    if not request.code.strip():

        raise HTTPException(

            status_code=400,

            detail="Code cannot be empty"

        )


    trace = parse_and_trace(

        request.code,

        request.stdin

    )


    return {

        "message": (

            "Trace ready."

            if trace

            else "No executable statements found."

        ),

        "total_steps": len(trace),

        "trace": trace,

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
    # 1. Find the document and verify ownership
    result = await db.execute(
        select(Document).where(
            Document.id == doc_id,
            Document.user_id == current_user.id,
        ).with_for_update()
    )

    doc = result.scalar_one_or_none()

    if doc is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found"
        )

    # Save file path before deleting the database record
    file_path = doc.file_path

    # 2. Update database records
    try:
        # Preserve quiz history by removing the document reference
        await db.execute(
            update(QuizResult)
            .where(QuizResult.document_id == doc_id)
            .values(document_id=None)
        )

        # Delete the document record
        await db.delete(doc)

        # Commit both database changes together
        await db.commit()

    except Exception:
        await db.rollback()

        logger.exception(
            "Failed to delete document %s from database",
            doc_id
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to remove document from database."
        )

    # 3. Delete document embeddings from ChromaDB
    try:
        collection_name = get_collection_name(doc_id)

        collections = chroma_client.list_collections()

        collection_names = [
            getattr(collection, "name", collection)
            for collection in collections
        ]

        if collection_name in collection_names:
            chroma_client.delete_collection(
                name=collection_name
            )

    except Exception:
        logger.exception(
            "Failed to remove ChromaDB embeddings for document %s",
            doc_id
        )

    # 4. Delete the physical PDF
    try:
        if file_path:
            os.remove(file_path)

    except FileNotFoundError:
        # The file was already removed
        pass

    except OSError:
        logger.exception(
            "Failed to remove physical PDF for document %s",
            doc_id
        )

    # 5. Return successful response
    return Response(status_code=status.HTTP_204_NO_CONTENT)




