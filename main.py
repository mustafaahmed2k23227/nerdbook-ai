from fastapi import FastAPI
from contextlib import asynccontextmanager
from database import engine, Base
from auth_routes import router as auth_router
from pdf_routes import router as pdf_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield

app = FastAPI(lifespan=lifespan)
app.include_router(auth_router)

@app.get("/")
async def root():
    return {"status": "NerdBook AI backend running"}


app.include_router(pdf_router)