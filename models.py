from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from database import Base
from sqlalchemy import JSON
from sqlalchemy import Index

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    
    
    full_name = Column(String, nullable=True)
    gender = Column(String, nullable=True)
    semester = Column(String, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    documents = relationship("Document", back_populates="owner")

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