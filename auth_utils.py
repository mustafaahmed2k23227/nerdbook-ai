import os

from datetime import (
    datetime,
    timedelta,
    timezone
)

from dotenv import load_dotenv

from jose import JWTError, jwt

from passlib.context import CryptContext


# =========================================
# LOAD ENVIRONMENT VARIABLES
# =========================================

load_dotenv()


# =========================================
# PASSWORD HASHING CONFIGURATION
# =========================================

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)


# =========================================
# JWT CONFIGURATION
# =========================================

SECRET_KEY = os.getenv("JWT_SECRET_KEY")

ALGORITHM = os.getenv(
    "JWT_ALGORITHM",
    "HS256"
)

ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv(
        "ACCESS_TOKEN_EXPIRE_MINUTES",
        1440
    )
)


if not SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY is missing from environment variables."
    )


# =========================================
# HASH PASSWORD
# =========================================

def hash_password(password: str) -> str:

    if len(password.encode("utf-8")) > 72:
        raise ValueError(
            "Password exceeds the bcrypt limit of 72 bytes."
        )

    return pwd_context.hash(password)


# =========================================
# VERIFY PASSWORD
# =========================================

def verify_password(
    plain: str,
    hashed: str
) -> bool:

    return pwd_context.verify(
        plain,
        hashed
    )


# =========================================
# CREATE JWT ACCESS TOKEN
# =========================================

def create_access_token(
    user_id: int,
    token_version: int = 0
) -> str:

    now = datetime.now(timezone.utc)

    expire = now + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": expire,
        "token_version": token_version
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )


# =========================================
# DECODE JWT ACCESS TOKEN
# =========================================

def decode_token(token: str) -> dict | None:

    try:

        return jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={
                "require_exp": True,
                "require_sub": True
            }
        )

    except JWTError:

        return None