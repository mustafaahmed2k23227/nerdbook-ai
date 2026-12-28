from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import engine, Base
from auth_routes import router as auth_router
from pdf_routes import router as pdf_router
from planner_routes import router as planner_router
from focus_routes import router as focus_router
from practice_routes import router as practice_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield

app = FastAPI(lifespan=lifespan)

# ADD THIS CORS BLOCK
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], # Vite default port
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(pdf_router)
app.include_router(planner_router)
app.include_router(focus_router)
app.include_router(practice_router)

@app.get("/")
async def root():
    return {"status": "NerdBook AI backend running"}