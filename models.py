from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.sql import func
from sqlalchemy import BigInteger
from sqlalchemy.orm import relationship
from database import Base
from sqlalchemy import Boolean, Date, JSON
from sqlalchemy import Index

class User(Base):
    __tablename__ = "users"

    # =========================================
    # ACCOUNT INFORMATION
    # =========================================

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    email = Column(
        String,
        unique=True,
        index=True,
        nullable=False
    )

    hashed_password = Column(
        String,
        nullable=False
    )

    # =========================================
    # PERSONAL INFORMATION
    # =========================================

    full_name = Column(
        String,
        nullable=True
    )

    gender = Column(
        String,
        nullable=True
    )

    avatar = Column(
        Text,
        nullable=True
    )

    # =========================================
    # ACADEMIC INFORMATION
    # =========================================

    university = Column(
        String(150),
        nullable=True
    )

    degree = Column(
        String(120),
        nullable=True
    )

    semester = Column(
        String,
        nullable=True
    )

    # =========================================
    # ACCOUNT SECURITY
    # =========================================

    password_changed_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    token_version = Column(
        Integer,
        nullable=False,
        default=0,
        server_default="0"
    )

    # =========================================
    # ACCOUNT CREATION DATE
    # =========================================

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    # =========================================
    # RELATIONSHIPS
    # =========================================

    documents = relationship(
        "Document",
        back_populates="owner"
    )

class Document(Base):
    __tablename__ = "documents"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    extracted_text = Column(Text, nullable=True)  # filled after extraction
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    owner = relationship("User", back_populates="documents")

class QuizResult(Base):
    __tablename__ = "quiz_results"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=True)
    score = Column(Integer, nullable=False)
    total_questions = Column(Integer, nullable=False)
    weak_topics = Column(String, nullable=True) # Stored as a comma-separated string
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # ============================================
# TARGETED PRACTICE QUIZZES
# ============================================

class PracticeSession(Base):

    __tablename__ = "practice_sessions"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    document_id = Column(
        Integer,
        ForeignKey(
            "documents.id",
            ondelete="SET NULL"
        ),
        nullable=True
    )

    topic = Column(
        String(200),
        nullable=False
    )

    difficulty = Column(
        String(20),
        nullable=False
    )

    questions = Column(
        JSON,
        nullable=False
    )

    answers = Column(
        JSON,
        nullable=True
    )

    correctness = Column(
        JSON,
        nullable=True
    )

    score = Column(
        Integer,
        nullable=True
    )

    total_questions = Column(
        Integer,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    submitted_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    __table_args__ = (
        Index(
            "ix_practice_user_topic",
            "user_id",
            "topic"
        ),
    )

# ============================================
# STUDY PLAN MODEL
# ============================================

class StudyPlan(Base):

    __tablename__ = "study_plans"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    name = Column(
        String(100),
        nullable=False
    )

    settings = Column(
        JSON,
        nullable=False
    )

    source = Column(
        String(32),
        nullable=False
    )


# ============================================
# STUDY TASK MODEL
# ============================================

class StudyTask(Base):

    __tablename__ = "study_tasks"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    plan_id = Column(
        Integer,
        ForeignKey(
            "study_plans.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    document_id = Column(
        Integer,
        ForeignKey(
            "documents.id",
            ondelete="SET NULL"
        ),
        nullable=True
    )

    day = Column(
        Date,
        nullable=False
    )

    title = Column(
        String(240),
        nullable=False
    )

    notes = Column(
        String(600),
        nullable=False
    )

    priority = Column(
        Integer,
        nullable=False
    )

    minutes = Column(
        Integer,
        nullable=False
    )

    done = Column(
        Boolean,
        default=False,
        nullable=False
    )
# ============================================
# PHASE 3 — STUDY FOCUS SESSIONS
# ============================================

class StudySession(Base):

    __tablename__ = "study_sessions"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    task_id = Column(
        Integer,
        ForeignKey(
            "study_tasks.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    # focus, short or long
    kind = Column(
        String(12),
        nullable=False
    )

    # Planned duration in milliseconds
    limit_ms = Column(
        Integer,
        nullable=False
    )

    # Previously accumulated active time
    elapsed_ms = Column(
        Integer,
        nullable=False,
        default=0
    )

    # Timestamp when timer started or resumed
    running_since = Column(
        BigInteger,
        nullable=True
    )

    # Timestamp when session ended
    ended = Column(
        BigInteger,
        nullable=True
    )    