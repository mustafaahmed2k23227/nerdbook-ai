from collections import defaultdict

from datetime import datetime, timezone

from typing import Literal

import logging

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from fastapi.concurrency import run_in_threadpool

from pydantic import BaseModel, Field

from sqlalchemy import select

from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db

from deps import get_current_user

from models import (
    User,
    Document,
    PracticeSession
)

from ai_service import generate_targeted_quiz

from rag_service import retrieve_chunks


router = APIRouter(
    prefix="/practice",
    tags=["Targeted Practice"]
)

logger = logging.getLogger(__name__)


# ============================================
# REQUEST MODELS
# ============================================

class PracticeGenerateRequest(BaseModel):

    document_id: int = Field(gt=0)

    topic: str = Field(
        min_length=1,
        max_length=200
    )

    num_questions: Literal[5, 10, 15] = 5

    difficulty: Literal[
        "Easy",
        "Medium",
        "Hard"
    ] = "Easy"


class PracticeSubmitRequest(BaseModel):

    answers: list[int] = Field(
        min_length=1,
        max_length=15
    )


# ============================================
# MASTERY CALCULATION
# ============================================

def calculate_mastery(answer_history):

    recent_answers = answer_history[-10:]

    attempted = len(answer_history)

    recent_count = len(recent_answers)

    correct = sum(recent_answers)

    accuracy = (
        round(
            correct / recent_count * 100,
            1
        )
        if recent_count else 0
    )

    if recent_count < 10:

        status = "Assessing"

    elif accuracy >= 80:

        status = "Mastered"

    elif accuracy >= 60:

        status = "Improving"

    elif accuracy >= 40:

        status = "Learning"

    else:

        status = "Needs Practice"

    return {
        "accuracy": accuracy,
        "status": status,
        "total_attempted": attempted,
        "recent_attempted": recent_count,
        "recent_correct": correct
    }


# ============================================
# GET AVAILABLE PRACTICE DOCUMENTS
# ============================================

@router.get("/documents")
async def get_practice_documents(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    result = await db.execute(
        select(
            Document.id,
            Document.filename
        )
        .where(
            Document.user_id == current_user.id,
            Document.extracted_text.is_not(None),
            Document.extracted_text != ""
        )
        .order_by(
            Document.created_at.desc()
        )
    )

    documents = result.all()

    return [
        {
            "id": document.id,
            "filename": document.filename
        }

        for document in documents
    ]


# ============================================
# GENERATE TARGETED QUIZ
# ============================================

@router.post("/generate")
async def generate_practice_quiz(
    request: PracticeGenerateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    topic = request.topic.strip()

    if not topic:

        raise HTTPException(
            status_code=400,
            detail="A topic is required."
        )

    # Verify document ownership
    result = await db.execute(
        select(Document)
        .where(
            Document.id == request.document_id,
            Document.user_id == current_user.id
        )
    )

    document = result.scalar_one_or_none()

    if document is None:

        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    if not document.extracted_text:

        raise HTTPException(
            status_code=400,
            detail="This document has no extracted text."
        )

    document_id = document.id

    document_name = document.filename

    user_id = current_user.id

    # Release the database connection before
    # retrieving context and generating questions
    await db.rollback()

    # Retrieve relevant PDF content
    try:

        chunks = await run_in_threadpool(
            retrieve_chunks,
            document_id,
            topic,
            top_k=8
        )

    except Exception:

        logger.exception(
            "Practice document retrieval failed."
        )

        raise HTTPException(
            status_code=503,
            detail=(
                "Unable to retrieve document content. "
                "Please try another PDF."
            )
        )

    if not chunks:

        raise HTTPException(
            status_code=400,
            detail=(
                "No relevant study material was found."
            )
        )

    # Join retrieved text chunks
    context = "\n\n".join(
        chunk
        for chunk in chunks
        if isinstance(chunk, str)
        and chunk.strip()
    )

    if not context.strip():

        raise HTTPException(
            status_code=400,
            detail="No usable document content found."
        )

    # Generate targeted questions
    try:

        questions = await generate_targeted_quiz(
            topic=topic,
            context=context,
            num_questions=request.num_questions,
            difficulty=request.difficulty
        )

    except Exception:

        logger.exception(
            "Targeted quiz generation failed."
        )

        raise HTTPException(
            status_code=503,
            detail=(
                "Unable to generate the quiz. "
                "Please try again."
            )
        )

    if not questions:

        raise HTTPException(
            status_code=400,
            detail=(
                "This PDF does not contain enough "
                "relevant material for this topic. "
                "Try another PDF or fewer questions."
            )
        )

    # Verify the document still exists
    result = await db.execute(
        select(Document.id)
        .where(
            Document.id == document_id,
            Document.user_id == user_id
        )
        .with_for_update()
    )

    if result.scalar_one_or_none() is None:

        raise HTTPException(
            status_code=404,
            detail="The source document is no longer available."
        )

    # Save questions and correct answers
    session = PracticeSession(
        user_id=user_id,
        document_id=document_id,
        topic=topic,
        difficulty=request.difficulty,
        questions=questions,
        total_questions=len(questions)
    )

    db.add(session)

    try:

        await db.flush()

        session_id = session.id

        await db.commit()

    except Exception:

        await db.rollback()

        logger.exception(
            "Failed to save practice session."
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to save quiz session."
        )

    # Return only public question information
    return {
        "session_id": session_id,
        "topic": topic,
        "document": document_name,
        "difficulty": request.difficulty,

        "questions": [
            {
                "question": question["question"],
                "options": question["options"]
            }

            for question in questions
        ]
    }


# ============================================
# SUBMIT TARGETED QUIZ
# ============================================

@router.post("/{session_id}/submit")
async def submit_practice_quiz(
    session_id: int,
    request: PracticeSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    result = await db.execute(
        select(PracticeSession)
        .where(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id
        )
        .with_for_update()
    )

    session = result.scalar_one_or_none()

    if session is None:

        raise HTTPException(
            status_code=404,
            detail="Practice quiz not found."
        )

    if session.submitted_at is not None:

        raise HTTPException(
            status_code=409,
            detail="This quiz has already been submitted."
        )

    if len(request.answers) != session.total_questions:

        raise HTTPException(
            status_code=400,
            detail="Please answer every question."
        )

    if any(
        answer not in range(4)
        for answer in request.answers
    ):

        raise HTTPException(
            status_code=400,
            detail="Invalid answer selection."
        )

    correctness = []

    review = []

    # Grade answers on the backend
    for index, question in enumerate(
        session.questions
    ):

        selected = request.answers[index]

        correct_index = question["correct_index"]

        is_correct = selected == correct_index

        correctness.append(is_correct)

        review.append({
            "question": question["question"],

            "options": question["options"],

            "selected_index": selected,

            "correct_index": correct_index,

            "is_correct": is_correct,

            "explanation": question["explanation"]
        })

    score = sum(correctness)

    total = session.total_questions

    topic = session.topic

    percentage = round(
        score / total * 100,
        1
    )

    session.answers = request.answers

    session.correctness = correctness

    session.score = score

    session.submitted_at = datetime.now(
        timezone.utc
    )

    try:

        await db.commit()

    except Exception:

        await db.rollback()

        logger.exception(
            "Failed to save practice results."
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to save quiz results."
        )

    return {
        "topic": topic,
        "score": score,
        "total": total,
        "percentage": percentage,
        "review": review
    }


# ============================================
# GET TOPIC MASTERY
# ============================================

@router.get("/mastery")
async def get_topic_mastery(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    result = await db.execute(
        select(
            PracticeSession.topic,
            PracticeSession.correctness,
            PracticeSession.submitted_at
        )
        .where(
            PracticeSession.user_id == current_user.id,
            PracticeSession.submitted_at.is_not(None)
        )
        .order_by(
            PracticeSession.submitted_at.asc(),
            PracticeSession.id.asc()
        )
    )

    sessions = result.all()

    grouped = defaultdict(list)

    display_names = {}

    quiz_counts = defaultdict(int)

    for session in sessions:

        topic_key = (
            " ".join(
                session.topic.split()
            ).casefold()
        )

        display_names[topic_key] = session.topic

        grouped[topic_key].extend(
            session.correctness or []
        )

        quiz_counts[topic_key] += 1

    topics = []

    for topic_key, answers in grouped.items():

        mastery = calculate_mastery(answers)

        topics.append({
            "topic": display_names[topic_key],

            "quiz_count": quiz_counts[topic_key],

            **mastery
        })

    topics.sort(
        key=lambda item: item["accuracy"]
    )

    mastered_count = sum(
        1
        for topic in topics
        if topic["status"] == "Mastered"
    )

    return {
        "topics": topics,

        "total_topics": len(topics),

        "mastered_topics": mastered_count,

        "total_practice_quizzes": len(sessions),

        "total_practice_questions": sum(
            len(answers)
            for answers in grouped.values()
        )
    }