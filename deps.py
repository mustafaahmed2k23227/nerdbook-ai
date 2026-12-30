from fastapi import (
    Depends,
    HTTPException,
    status
)

from fastapi.security import (
    HTTPBearer,
    HTTPAuthorizationCredentials
)

from sqlalchemy.ext.asyncio import AsyncSession

from sqlalchemy import select

from database import get_db

from models import User

from auth_utils import decode_token


# =========================================
# AUTHENTICATION SCHEME
# =========================================

security = HTTPBearer()


# =========================================
# AUTHENTICATION ERROR
# =========================================

def authentication_error(message: str):

    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=message,
        headers={
            "WWW-Authenticate": "Bearer"
        }
    )


# =========================================
# GET CURRENT AUTHENTICATED USER
# =========================================

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(
        security
    ),
    db: AsyncSession = Depends(get_db)
) -> User:

    token = credentials.credentials

    payload = decode_token(token)


    # =====================================
    # VERIFY TOKEN
    # =====================================

    if payload is None:

        raise authentication_error(
            "Invalid or expired token."
        )


    # =====================================
    # VERIFY USER ID
    # =====================================

    user_id = payload.get("sub")

    if user_id is None:

        raise authentication_error(
            "Invalid authentication token."
        )

    try:

        user_id = int(user_id)

    except (TypeError, ValueError):

        raise authentication_error(
            "Invalid authentication token."
        )


    # =====================================
    # FETCH USER
    # =====================================

    result = await db.execute(
        select(User).where(
            User.id == user_id
        )
    )

    user = result.scalar_one_or_none()

    if user is None:

        raise authentication_error(
            "User no longer exists."
        )


    # =====================================
    # VERIFY SESSION VERSION
    # =====================================

    token_version = payload.get(
        "token_version",
        0
    )

    if token_version != user.token_version:

        raise authentication_error(
            "Your session has expired. Please log in again."
        )


    # =====================================
    # RETURN AUTHENTICATED USER
    # =====================================

    return user