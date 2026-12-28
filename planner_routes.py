from datetime import date, datetime, timedelta, timezone

from collections import Counter, defaultdict

from typing import Literal

import logging
import re

from ai_service import generate_daily_study_tip
from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from pydantic import BaseModel, Field

from sqlalchemy import select

from sqlalchemy.ext.asyncio import AsyncSession

from pdf_routes import get_db, get_current_user

from models import (
    User,
    Document,
    QuizResult,
    StudyPlan,
    StudyTask
)

import models

from ai_service import generate_study_activities


router = APIRouter(
    prefix="/plans",
    tags=["Study Planner"]
)

logger = logging.getLogger(__name__)


# Pakistan Standard Time

PKT = timezone(timedelta(hours=5))


def get_today():

    return datetime.now(PKT).date()


# ============================================
# REQUEST MODELS
# ============================================

class SelectedTopic(BaseModel):

    name: str = Field(
        min_length=1,
        max_length=200
    )

    priority: int = Field(
        default=2,
        ge=1,
        le=3
    )


class StudyPlanRequest(BaseModel):

    name: str = Field(
        min_length=1,
        max_length=100
    )

    goal: Literal[
        "Exam Preparation",
        "Revision",
        "Concept Mastery"
    ]

    start: date

    deadline: date

    daily: int = Field(
        ge=30,
        le=480
    )

    session: Literal[
        25,
        45,
        60,
        90
    ]

    time: Literal[
        "Morning",
        "Afternoon",
        "Evening",
        "Flexible"
    ]

    intensity: Literal[
        "Relaxed",
        "Balanced",
        "Intensive"
    ]

    weekdays: list[int] = Field(
        min_length=1,
        max_length=7
    )

    documents: list[int] = Field(
        default_factory=list,
        max_length=12
    )

    topics: list[SelectedTopic] = Field(
        default_factory=list,
        max_length=30
    )


# ============================================
# GET AVAILABLE DOCUMENTS AND WEAK TOPICS
# ============================================

@router.get("/options")
async def get_planner_options(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Fetch uploaded documents

    document_result = await db.execute(

        select(
            Document.id,
            Document.filename
        )
        .where(
            Document.user_id == current_user.id
        )
        .order_by(
            Document.created_at.desc()
        )
    )

    documents = [

        {
            "id": document.id,
            "filename": document.filename
        }

        for document in document_result.all()
    ]


    # Fetch historical weak topics

    quiz_result = await db.execute(

        select(QuizResult.weak_topics)
        .where(
            QuizResult.user_id == current_user.id
        )
    )

    topic_counts = Counter()

    topic_names = {}

    for raw_topics in quiz_result.scalars().all():

        if not raw_topics:
            continue

        for topic in raw_topics.split(","):

            topic = " ".join(topic.split())

            if not topic:
                continue

            key = topic.casefold()

            topic_counts[key] += 1

            topic_names[key] = topic


    # Fetch existing topic mastery

    mastery_answers = defaultdict(list)

    PracticeSession = getattr(
        models,
        "PracticeSession",
        None
    )

    if PracticeSession is not None:

        practice_result = await db.execute(

            select(
                PracticeSession.topic,
                PracticeSession.correctness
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

        for session in practice_result.all():

            key = " ".join(
                session.topic.split()
            ).casefold()

            mastery_answers[key].extend(
                session.correctness or []
            )


    # Prepare topic information

    weak_topics = []

    for key, count in topic_counts.most_common():

        recent_answers = mastery_answers[key][-10:]

        mastery = None

        if len(recent_answers) == 10:

            mastery = round(
                sum(recent_answers) / 10 * 100,
                1
            )

        if count >= 4:

            priority = 3

        elif count >= 2:

            priority = 2

        else:

            priority = 1

        weak_topics.append({

            "name": topic_names[key],

            "count": count,

            "priority": priority,

            "mastery": mastery
        })

    return {

        "documents": documents,

        "weak_topics": weak_topics,

        "today": get_today()
    }


# ============================================
# STANDARD STUDY ACTIVITIES
# ============================================

def fallback_activities(goal):

    activities = {

        "Exam Preparation": [

            "Review the main concepts and identify important examination points.",

            "Attempt practice questions without looking at your notes.",

            "Review incorrect answers and complete a timed self-assessment."
        ],

        "Revision": [

            "Summarize the important concepts in your own words.",

            "Use active recall to test your understanding.",

            "Review difficult concepts and correct missing details."
        ],

        "Concept Mastery": [

            "Understand the fundamental concepts and explain their purpose.",

            "Work through practical examples and applications.",

            "Explain the topic independently and identify remaining gaps."
        ]
    }

    return activities[goal]


# ============================================
# GENERATE STUDY PLAN
# ============================================

@router.post("/generate")
async def generate_plan(
    request: StudyPlanRequest,

    db: AsyncSession = Depends(get_db),

    current_user: User = Depends(get_current_user)
):

    today = get_today()

    user_id = current_user.id


    # ========================================
    # VALIDATE INPUT
    # ========================================

    if not request.name.strip():

        raise HTTPException(
            status_code=400,
            detail="Please enter a plan name."
        )

    if request.start < today:

        raise HTTPException(
            status_code=400,
            detail="Start date cannot be in the past."
        )

    if request.deadline < request.start:

        raise HTTPException(
            status_code=400,
            detail="Deadline cannot be before the start date."
        )

    if (request.deadline - request.start).days >= 366:

        raise HTTPException(
            status_code=400,
            detail="A plan cannot exceed 366 days."
        )

    if request.session > request.daily:

        raise HTTPException(
            status_code=400,
            detail="Session duration exceeds daily available time."
        )

    if any(
        day < 0 or day > 6
        for day in request.weekdays
    ):

        raise HTTPException(
            status_code=400,
            detail="Invalid study days."
        )

    if not request.topics and not request.documents:

        raise HTTPException(
            status_code=400,
            detail="Select at least one topic or document."
        )


    # ========================================
    # CALCULATE AVAILABLE STUDY DAYS
    # ========================================

    available_days = []

    current_day = request.start

    while current_day <= request.deadline:

        if current_day.weekday() in request.weekdays:

            available_days.append(current_day)

        current_day += timedelta(days=1)

    if not available_days:

        raise HTTPException(
            status_code=400,
            detail="No selected study days fall within the date range."
        )


    # ========================================
    # VALIDATE SELECTED DOCUMENTS
    # ========================================

    document_ids = list(
        dict.fromkeys(request.documents)
    )

    documents = {}

    if document_ids:

        result = await db.execute(

            select(
                Document.id,
                Document.filename
            )
            .where(
                Document.user_id == user_id,

                Document.id.in_(document_ids)
            )
        )

        documents = {

            document.id: document.filename

            for document in result.all()
        }

        if len(documents) != len(document_ids):

            raise HTTPException(
                status_code=404,
                detail="One or more documents are unavailable."
            )


    # ========================================
    # PREPARE TOPICS
    # ========================================

    items = []

    seen_topics = set()

    for topic in request.topics:

        name = " ".join(topic.name.split())

        if not name:

            raise HTTPException(
                status_code=400,
                detail="Topic names cannot be empty."
            )

        key = name.casefold()

        if key in seen_topics:
            continue

        seen_topics.add(key)

        items.append({

            "name": name,

            "priority": topic.priority,

            "document_id": None
        })

    for document_id in document_ids:

        items.append({

            "name": documents[document_id][:200],

            "priority": 1,

            "document_id": document_id
        })


    # High-priority topics first

    items.sort(
        key=lambda item: item["priority"],
        reverse=True
    )


    # ========================================
    # CALCULATE SCHEDULING CAPACITY
    # ========================================

    sessions_per_day = (
        request.daily // request.session
    )

    total_capacity = (
        sessions_per_day * len(available_days)
    )

    if len(items) > total_capacity:

        raise HTTPException(
            status_code=400,

            detail=(
                f"You selected {len(items)} topics and documents, "
                f"but only {total_capacity} sessions are available. "
                "Increase your study time, extend the deadline "
                "or remove some selections."
            )
        )


    # ========================================
    # GENERATE AI ACTIVITIES
    # ========================================

    topic_names = [

        item["name"]

        for item in items
    ]

    # Release the database connection
    # while waiting for AI generation

    await db.rollback()

    source = "AI"

    try:

        activities = await generate_study_activities(

            topics=topic_names,

            goal=request.goal,

            session_duration=request.session,

            intensity=request.intensity
        )

    except Exception as exc:

        logger.warning(
            "Using standard study activities: %s",
            type(exc).__name__
        )

        source = "Standard"

        activities = [

            fallback_activities(request.goal)

            for _ in items
        ]


    # ========================================
    # GENERATE SESSION QUEUE
    # ========================================

    intensity_rounds = {

        "Relaxed": 1,

        "Balanced": 2,

        "Intensive": 3
    }

    rounds = intensity_rounds[
        request.intensity
    ]

    queue = []

    # Give each selection one session
    # before adding extra practice

    for phase in range(rounds):

        for index, item in enumerate(items):

            queue.append({

                "index": index,

                "phase": phase
            })

    # Additional revision for high priority topics

    if request.intensity != "Relaxed":

        for index, item in enumerate(items):

            if item["priority"] == 3:

                queue.append({

                    "index": index,

                    "phase": 2
                })

    requested_sessions = len(queue)

    queue = queue[:total_capacity]


    # ========================================
    # DISTRIBUTE TASKS ACROSS STUDY DAYS
    # ========================================

    scheduled_tasks = []

    phase_names = [

        "Study",

        "Practice",

        "Revise"
    ]

    total_sessions = len(queue)

    day_count = len(available_days)

    for position, entry in enumerate(queue):

        if total_sessions == 1:

            day_index = 0

        elif total_sessions <= day_count:

            day_index = (
                position * (day_count - 1)
                // (total_sessions - 1)
            )

        else:

            day_index = (
                position * day_count
                // total_sessions
            )

        item_index = entry["index"]

        phase = entry["phase"]

        item = items[item_index]

        scheduled_tasks.append({

            "day": available_days[day_index],

            "title": (
                f"{phase_names[phase]} · "
                f"{item['name']}"
            ),

            "notes": activities[item_index][phase],

            "priority": item["priority"],

            "minutes": request.session,

            "document_id": item["document_id"]
        })


    # ========================================
    # SAVE PLAN IN DATABASE
    # ========================================

    if document_ids:

        result = await db.execute(

            select(Document.id)
            .where(
                Document.user_id == user_id,

                Document.id.in_(document_ids)
            )
            .with_for_update()
        )

        available_ids = set(
            result.scalars().all()
        )

        if available_ids != set(document_ids):

            raise HTTPException(
                status_code=409,
                detail="A selected document was removed. Please try again."
            )

    try:

        plan = StudyPlan(

            user_id=user_id,

            name=request.name.strip(),

            settings=request.model_dump(
                mode="json",
                exclude={"name"}
            ),

            source=source
        )

        db.add(plan)

        await db.flush()

        plan_id = plan.id

        for task in scheduled_tasks:

            db.add(

                StudyTask(

                    plan_id=plan_id,

                    document_id=task["document_id"],

                    day=task["day"],

                    title=task["title"],

                    notes=task["notes"],

                    priority=task["priority"],

                    minutes=task["minutes"],

                    done=False
                )
            )

        await db.commit()

    except Exception:

        await db.rollback()

        logger.exception(
            "Failed to save study plan."
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to save your study plan."
        )


    return {

        "id": plan_id,

        "name": request.name.strip(),

        "source": source,

        "total_tasks": len(scheduled_tasks),

        "total_minutes": (
            len(scheduled_tasks) * request.session
        ),

        "study_days": len(available_days),

        "deadline": request.deadline,

        "preferred_time": request.time,

        "limited_by_capacity": (
            requested_sessions > total_capacity
        ),

        "tasks": scheduled_tasks
    }


# ============================================
# GET LATEST SAVED STUDY PLAN
# ============================================

@router.get("/latest")
async def get_latest_plan(

    db: AsyncSession = Depends(get_db),

    current_user: User = Depends(get_current_user)
):

    result = await db.execute(

        select(StudyPlan)
        .where(
            StudyPlan.user_id == current_user.id
        )
        .order_by(
            StudyPlan.id.desc()
        )
        .limit(1)
    )

    plan = result.scalar_one_or_none()

    if plan is None:

        return None

    task_result = await db.execute(

        select(StudyTask)
        .where(
            StudyTask.plan_id == plan.id
        )
        .order_by(
            StudyTask.day.asc(),
            StudyTask.id.asc()
        )
    )

    tasks = task_result.scalars().all()

    return {

        "id": plan.id,

        "name": plan.name,

        "source": plan.source,

        "total_tasks": len(tasks),

        "total_minutes": sum(
            task.minutes for task in tasks
        ),

        "deadline": plan.settings.get("deadline"),

        "preferred_time": plan.settings.get("time"),

        "tasks": [

            {

                "day": task.day,

                "title": task.title,

                "notes": task.notes,

                "priority": task.priority,

                "minutes": task.minutes,

                "document_id": task.document_id
            }

            for task in tasks
        ]
    }
# ============================================
# PHASE 2 — REQUEST MODELS
# ============================================

class PlanName(BaseModel):

    name: str = Field(
        min_length=1,
        max_length=100
    )


class TaskEdit(BaseModel):

    done: bool | None = None

    title: str | None = Field(
        default=None,
        min_length=1,
        max_length=240
    )

    day: date | None = None


# ============================================
# VERIFY PLAN OWNERSHIP
# ============================================

async def owned_plan(
    db,
    uid,
    pid
):

    plan = await db.scalar(

        select(StudyPlan)
        .where(
            StudyPlan.id == pid,
            StudyPlan.user_id == uid
        )
        .with_for_update()
    )

    if plan is None:

        raise HTTPException(
            status_code=404,
            detail="Plan not found."
        )

    return plan


# ============================================
# GET SAVED STUDY PLANS
# ============================================

@router.get("/saved")
async def saved(

    plan_id: int | None = None,

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    result = await db.scalars(

        select(StudyPlan)
        .where(
            StudyPlan.user_id == user.id
        )
        .order_by(
            StudyPlan.id.desc()
        )
    )

    plans = result.all()

    menu = [

        {
            "id": plan.id,
            "name": plan.name
        }

        for plan in plans
    ]

    if not plans:

        return {

            "plans": [],

            "plan": None
        }

    # Select requested plan or newest plan

    selected_plan = next(

        (
            plan
            for plan in plans
            if plan.id == plan_id
        ),

        plans[0]
    )

    task_result = await db.scalars(

        select(StudyTask)
        .where(
            StudyTask.plan_id == selected_plan.id
        )
        .order_by(
            StudyTask.day.asc(),
            StudyTask.id.asc()
        )
    )

    tasks = task_result.all()

    return {

        "plans": menu,

        "plan": {

            "id": selected_plan.id,

            "name": selected_plan.name,

            "settings": selected_plan.settings,

            "source": selected_plan.source,

            "today": get_today(),

            "tasks": tasks
        }
    }


# ============================================
# RENAME STUDY PLAN
# ============================================

@router.patch("/saved/{pid}")
async def rename_plan(

    pid: int,

    data: PlanName,

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    plan = await owned_plan(
        db,
        user.id,
        pid
    )

    if not data.name.strip():

        raise HTTPException(
            status_code=400,
            detail="Enter a plan name."
        )

    plan.name = data.name.strip()

    await db.commit()

    return {

        "ok": True
    }


# ============================================
# UPDATE STUDY TASK
# ============================================

@router.patch("/saved/{pid}/tasks/{tid}")
async def edit_task(

    pid: int,

    tid: int,

    data: TaskEdit,

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    plan = await owned_plan(
        db,
        user.id,
        pid
    )

    task = await db.scalar(

        select(StudyTask)
        .where(
            StudyTask.id == tid,

            StudyTask.plan_id == pid
        )
    )

    if task is None:

        raise HTTPException(
            status_code=404,
            detail="Task not found."
        )


    # Update task title

    if data.title is not None:

        if not data.title.strip():

            raise HTTPException(
                status_code=400,
                detail="Enter a task title."
            )

        task.title = data.title.strip()


    # Reschedule task

    if (
        data.day is not None
        and data.day != task.day
    ):

        settings = plan.settings

        if not (
            settings["start"]
            <= data.day.isoformat()
            <= settings["deadline"]
        ):

            raise HTTPException(
                status_code=400,

                detail=(
                    "Choose a date inside "
                    "this study plan."
                )
            )

        # Prevent moving tasks to rest days

        if data.day.weekday() not in settings["weekdays"]:

            raise HTTPException(
                status_code=400,
                detail="This is a rest day."
            )

        # Calculate occupied study time

        minutes = await db.scalars(

            select(StudyTask.minutes)
            .where(
                StudyTask.plan_id == pid,

                StudyTask.day == data.day
            )
        )

        occupied_minutes = sum(minutes)

        # Prevent daily overbooking

        if (
            occupied_minutes + task.minutes
            > settings["daily"]
        ):

            raise HTTPException(
                status_code=400,

                detail=(
                    "This day is full. "
                    "Choose another study day."
                )
            )

        task.day = data.day


    # Update completion status

    if data.done is not None:

        task.done = data.done


    await db.commit()

    return {

        "ok": True
    }


# ============================================
# DELETE STUDY PLAN
# ============================================

@router.delete("/saved/{pid}")
async def delete_plan(

    pid: int,

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    plan = await owned_plan(
        db,
        user.id,
        pid
    )

    await db.delete(plan)

    await db.commit()

    return {

        "ok": True
    }

# ============================================
# PHASE 4 — ADAPTIVE STUDY PLANNING
# ============================================

class Proposal(BaseModel):

    mode: Literal[
        "overdue",
        "balance"
    ]

    moves: list[dict]

    day: date


# ============================================
# NORMALIZE STUDY TOPIC
# ============================================

def topic_key(title):

    text = re.sub(

        r"^(study|practice|revise|review)\s*·\s*",

        "",

        title,

        flags=re.I
    )

    return " ".join(
        text.split()
    ).casefold()


# ============================================
# GENERATE RESCHEDULING PREVIEW
# ============================================

def make_preview(

    plan,

    tasks,

    mastery,

    active,

    mode,

    today
):

    settings = plan.settings


    # ========================================
    # CALCULATE REMAINING AVAILABLE DAYS
    # ========================================

    first = max(

        today,

        date.fromisoformat(
            settings["start"]
        )
    )

    end = date.fromisoformat(
        settings["deadline"]
    )

    days = [

        first + timedelta(days=index)

        for index in range(
            (end - first).days + 1
        )

        if (
            first.weekday() + index
        ) % 7 in settings["weekdays"]
    ]


    # ========================================
    # CLASSIFY TASKS
    # ========================================

    used = Counter()

    pending = []

    movable = []

    for task in tasks:

        if not task.done:

            pending.append(task)

        # Protect completed tasks,
        # active timers and existing future
        # tasks in overdue-only mode

        if (

            task.done

            or task.id in active

            or (
                mode == "overdue"
                and task.day >= today
            )

        ):

            used[task.day] += task.minutes

        else:

            movable.append(task)


    # ========================================
    # GET TOPIC ACCURACY
    # ========================================

    def accuracy(task):

        if task.document_id:

            return None

        return mastery.get(

            topic_key(task.title)
        )


    # ========================================
    # CALCULATE TASK PRIORITY
    # ========================================

    def rank(task):

        score = accuracy(task)

        if score is None:

            weight = 1

        elif score < 60:

            weight = 0

        elif score >= 80:

            weight = 2

        else:

            weight = 1

        return (

            weight,

            -task.priority,

            task.day,

            task.id
        )


    # ========================================
    # IDENTIFY RECOMMENDED STUDY TASK
    # ========================================

    due = sorted(

        [
            task
            for task in pending
            if task.day <= today
        ],

        key=rank
    )

    if due:

        recommended = due[0]

    else:

        recommended = min(

            pending,

            key=lambda task: (
                task.day,
                rank(task)
            ),

            default=None
        )


    suggestion = None

    if recommended:

        suggestion = {

            "title": recommended.title,

            "day": recommended.day.isoformat(),

            "minutes": recommended.minutes,

            "accuracy": accuracy(recommended),

            "notes": recommended.notes
        }


    # ========================================
    # RESCHEDULE ELIGIBLE TASKS
    # ========================================

    moves = []

    missed = []

    for task in sorted(
        movable,
        key=rank
    ):

        # Find days with sufficient capacity

        free = [

            day

            for day in days

            if (
                used[day] + task.minutes
                <= settings["daily"]
            )
        ]

        if not free:

            missed.append(task)

            continue


        # Balanced mode distributes workload.
        # Overdue mode chooses earliest free day.

        if mode == "balance":

            destination = min(

                free,

                key=lambda day: (
                    used[day],
                    day
                )
            )

        else:

            destination = free[0]


        used[destination] += task.minutes


        # Store only tasks whose dates change

        if destination != task.day:

            moves.append({

                "id": task.id,

                "title": task.title,

                "old": task.day.isoformat(),

                "new": destination.isoformat(),

                "minutes": task.minutes,

                "accuracy": accuracy(task)
            })


    # ========================================
    # RETURN PREVIEW
    # ========================================

    return {

        "day": today.isoformat(),

        "mode": mode,

        "suggestion": suggestion,

        # Prevent incomplete schedule updates

        "moves": [] if missed else moves,

        "missing": len(missed),

        "missing_minutes": sum(

            task.minutes

            for task in missed
        ),

        "available_days": len(days),

        "overdue": sum(

            task.day < today

            for task in pending
        ),

        "frozen": sum(

            task.id in active

            for task in pending
        )
    }

# ============================================
# LOAD ADAPTIVE PLANNING DATA
# ============================================

async def snapshot(

    db,

    uid,

    pid,

    mode
):

    # Verify ownership

    plan = await owned_plan(

        db,

        uid,

        pid
    )


    # ========================================
    # FETCH STUDY TASKS
    # ========================================

    task_result = await db.scalars(

        select(StudyTask)
        .where(

            StudyTask.plan_id == pid
        )
        .order_by(

            StudyTask.id
        )
        .with_for_update()
    )

    tasks = task_result.all()


    # ========================================
    # FETCH TARGETED PRACTICE RESULTS
    # ========================================

    Practice = models.PracticeSession

    rows = await db.execute(

        select(

            Practice.topic,

            Practice.correctness
        )
        .where(

            Practice.user_id == uid,

            Practice.submitted_at.is_not(None)
        )
        .order_by(

            Practice.submitted_at,

            Practice.id
        )
    )


    # Store latest 10 answers per topic

    answers_by_topic = {}

    for name, answers in rows:

        key = topic_key(name)

        answers_by_topic[key] = (

            answers_by_topic.get(key, [])

            + (answers or [])

        )[-10:]


    # Calculate mastery using the same
    # threshold as Analytics Phase 3D

    scores = {

        key: sum(answers) * 10

        for key, answers
        in answers_by_topic.items()

        if len(answers) == 10
    }


    # ========================================
    # FETCH ACTIVE OR PAUSED TIMERS
    # ========================================

    Focus = models.StudySession

    active = set(

        await db.scalars(

            select(Focus.task_id)
            .where(

                Focus.user_id == uid,

                Focus.ended.is_(None)
            )
        )
    )


    # ========================================
    # BUILD RESCHEDULING INFORMATION
    # ========================================

    result = make_preview(

        plan,

        tasks,

        scores,

        active,

        mode,

        get_today()
    )

    return result, tasks

# ============================================
# PREVIEW SMART RESCHEDULING
# ============================================

@router.post("/saved/{pid}/preview")
async def preview_plan(

    pid: int,

    mode: Literal[
        "overdue",
        "balance"
    ] = "overdue",

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    result, _ = await snapshot(

        db,

        user.id,

        pid,

        mode
    )

    return result

# ============================================
# APPLY APPROVED SCHEDULE CHANGES
# ============================================

@router.post("/saved/{pid}/apply")
async def apply_plan(

    pid: int,

    data: Proposal,

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    uid = user.id


    # Coordinate changes with the focus timer

    await db.scalar(

        select(User.id)
        .where(

            User.id == uid
        )
        .with_for_update()
    )


    # Recalculate the proposed schedule
    # using current database information

    result, tasks = await snapshot(

        db,

        uid,

        pid,

        data.mode
    )


    # Reject stale or modified previews

    if (

        result["missing"]

        or not result["moves"]

        or data.day.isoformat() != result["day"]

        or data.moves != result["moves"]
    ):

        raise HTTPException(

            status_code=409,

            detail=(
                "Your schedule changed or is no "
                "longer available. Please refresh "
                "and preview again."
            )
        )


    tasks_by_id = {

        task.id: task

        for task in tasks
    }


    # Apply only verified date changes

    for move in result["moves"]:

        task = tasks_by_id[move["id"]]

        task.day = date.fromisoformat(

            move["new"]
        )


    await db.commit()


    return {

        "updated": len(result["moves"])
    }

# ============================================
# AI DAILY STUDY SUGGESTION
# ============================================

@router.post("/saved/{pid}/advice")
async def daily_advice(

    pid: int,

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    uid = user.id

    result, _ = await snapshot(

        db,

        uid,

        pid,

        "overdue"
    )

    suggestion = result["suggestion"]

    if not suggestion:

        raise HTTPException(

            status_code=400,

            detail=(
                "You have completed all "
                "your study tasks."
            )
        )


    plan = await db.scalar(

        select(StudyPlan)
        .where(

            StudyPlan.id == pid,

            StudyPlan.user_id == uid
        )
    )

    if plan is None:

        raise HTTPException(
            status_code=404,
            detail="Study plan not found."
        )


    ai_data = {

        "task": suggestion["title"],

        "description": suggestion["notes"],

        "session_minutes": suggestion["minutes"],

        "recent_topic_accuracy": suggestion["accuracy"],

        "overdue_tasks": result["overdue"],

        "remaining_study_days": result["available_days"],

        "study_goal": plan.settings.get("goal"),

        "preferred_study_time": plan.settings.get("time"),

        "study_intensity": plan.settings.get("intensity")
    }


    # Release database locks before contacting AI

    await db.rollback()


    try:

        tip = await generate_daily_study_tip(
            ai_data
        )

        return {

            "tip": tip
        }

    except Exception:

        logger.exception(
            "Unable to generate daily study advice."
        )

        raise HTTPException(

            status_code=503,

            detail=(
                "AI suggestions are temporarily "
                "unavailable. Your existing study "
                "activities are still available."
            )
        )