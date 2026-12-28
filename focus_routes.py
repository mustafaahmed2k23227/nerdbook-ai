import time

from typing import Literal

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from pydantic import BaseModel, Field

from sqlalchemy import select, func

from sqlalchemy.ext.asyncio import AsyncSession

from pdf_routes import (
    get_db,
    get_current_user
)

from models import (
    User,
    StudyPlan,
    StudyTask,
    StudySession
)


router = APIRouter(
    prefix="/focus",
    tags=["Focus Timer"]
)


# ============================================
# TIMER REQUEST MODEL
# ============================================

class Command(BaseModel):

    action: Literal[
        "sync",
        "start",
        "pause",
        "resume",
        "finish",
        "reset"
    ]

    session_id: int | None = None

    task_id: int | None = None

    kind: Literal[
        "focus",
        "short",
        "long"
    ] = "focus"

    minutes: int = Field(
        default=25,
        ge=1,
        le=120
    )


# ============================================
# TIME HELPERS
# ============================================

def now_ms():

    return time.time_ns() // 1_000_000


def elapsed(session, now):

    extra = (
        0
        if session.running_since is None
        else max(
            0,
            now - session.running_since
        )
    )

    return min(
        session.limit_ms,
        session.elapsed_ms + extra
    )


# ============================================
# MAIN TIMER ENDPOINT
# ============================================

@router.post("")
async def timer(

    cmd: Command,

    db: AsyncSession = Depends(get_db),

    user: User = Depends(get_current_user)
):

    uid = user.id


    # Prevent simultaneous timer operations
    # from multiple browser tabs

    await db.scalar(

        select(User.id)
        .where(
            User.id == uid
        )
        .with_for_update()
    )


    # Find active timer

    session = await db.scalar(

        select(StudySession)
        .where(
            StudySession.user_id == uid,

            StudySession.ended.is_(None)
        )
        .with_for_update()
    )

    now = now_ms()

    expired = None


    # ========================================
    # AUTOMATIC SESSION COMPLETION
    # ========================================

    if (
        session
        and session.running_since is not None
        and elapsed(session, now) >= session.limit_ms
    ):

        expired = session.id

        session.ended = (
            session.running_since
            + session.limit_ms
            - session.elapsed_ms
        )

        session.elapsed_ms = session.limit_ms

        session.running_since = None

        session = None


    # ========================================
    # START TIMER
    # ========================================

    if cmd.action == "start":

        if session:

            raise HTTPException(
                status_code=409,

                detail=(
                    "Finish or reset your current "
                    "timer first."
                )
            )


        # Verify ownership of the study task

        task = await db.scalar(

            select(StudyTask)
            .join(StudyPlan)
            .where(

                StudyTask.id == cmd.task_id,

                StudyPlan.user_id == uid
            )
        )

        if not task:

            raise HTTPException(
                status_code=404,
                detail="Task unavailable."
            )


        # Set focus or break duration

        minutes = {

            "short": 5,

            "long": 15

        }.get(cmd.kind, cmd.minutes)


        session = StudySession(

            user_id=uid,

            task_id=task.id,

            kind=cmd.kind,

            limit_ms=minutes * 60000,

            running_since=now
        )

        db.add(session)


    # ========================================
    # UPDATE EXISTING TIMER
    # ========================================

    elif (
        cmd.action != "sync"
        and not (
            expired
            and expired == cmd.session_id
        )
    ):

        if (
            not session
            or session.id != cmd.session_id
        ):

            raise HTTPException(
                status_code=409,

                detail=(
                    "Timer changed. "
                    "Refresh the timer."
                )
            )


        # RESET TIMER

        if cmd.action == "reset":

            await db.delete(session)

            session = None


        # RESUME TIMER

        elif cmd.action == "resume":

            if session.running_since is None:

                session.running_since = now


        # PAUSE OR FINISH TIMER

        else:

            session.elapsed_ms = elapsed(
                session,
                now
            )

            session.running_since = None

            if cmd.action == "finish":

                session.ended = now

                session = None


    await db.flush()


    # ========================================
    # PREPARE ACTIVE TIMER RESPONSE
    # ========================================

    active = None

    if session:

        task = await db.get(
            StudyTask,
            session.task_id
        )

        active = {

            "id": session.id,

            "task_id": session.task_id,

            "title": task.title,

            "kind": session.kind,

            "limit": session.limit_ms,

            "left": (
                session.limit_ms
                - elapsed(session, now)
            ),

            "paused": (
                session.running_since is None
            )
        }


    # ========================================
    # FETCH COMPLETED SESSION HISTORY
    # ========================================

    finished = [

        StudySession.user_id == uid,

        StudySession.ended.is_not(None)
    ]

    history = await db.execute(

        select(
            StudySession,
            StudyTask.title
        )
        .join(StudyTask)
        .where(*finished)
        .order_by(

            StudySession.ended.desc(),

            StudySession.id.desc()
        )
        .limit(20)
    )


    rows = [

        {

            "id": item.id,

            "task_id": item.task_id,

            "title": title,

            "kind": item.kind,

            "spent": item.elapsed_ms,

            "ended": item.ended,

            "full": (
                item.elapsed_ms == item.limit_ms
            )
        }

        for item, title in history
    ]


    # ========================================
    # CALCULATE TOTAL FOCUS TIME
    # ========================================

    focus_conditions = [

        *finished,

        StudySession.kind == "focus"
    ]

    total = await db.scalar(

        select(
            func.sum(
                StudySession.elapsed_ms
            )
        )
        .where(*focus_conditions)
    )


    # Count fully completed focus sessions

    rounds = await db.scalar(

        select(
            func.count(
                StudySession.id
            )
        )
        .where(

            *focus_conditions,

            StudySession.elapsed_ms
            == StudySession.limit_ms
        )
    )


    await db.commit()


    return {

        "active": active,

        "history": rows,

        "total": total or 0,

        "rounds": rounds
    }