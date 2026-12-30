import base64
import binascii

from datetime import datetime, timezone
from io import BytesIO
from pydantic import SecretStr

from fastapi.concurrency import run_in_threadpool

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_validator
)

from PIL import Image

from database import get_db

from models import User

from auth_utils import (
    hash_password,
    verify_password,
    create_access_token
)

from deps import get_current_user


# =========================================
# ROUTER
# =========================================

router = APIRouter(
    prefix="/auth",
    tags=["auth"]
)


# =========================================
# PROFILE IMAGE CONFIGURATION
# =========================================

AVATAR_PREFIX = "data:image/jpeg;base64,"

MAX_AVATAR_LENGTH = 180000

AVATAR_SIZE = (256, 256)


# =========================================
# REGISTER REQUEST
# =========================================

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str


# =========================================
# LOGIN REQUEST
# =========================================

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

# =========================================
# CHANGE PASSWORD REQUEST
# =========================================

class ChangePasswordRequest(BaseModel):

    current_password: SecretStr

    new_password: SecretStr

    confirm_password: SecretStr


# =========================================
# USER RESPONSE
# =========================================

class UserResponse(BaseModel):

    id: int

    email: str

    full_name: str | None = None

    gender: str | None = None

    semester: str | None = None

    university: str | None = None

    degree: str | None = None

    avatar: str | None = None

    created_at: datetime | None = None

    password_changed_at: datetime | None = None


# =========================================
# UPDATE PROFILE REQUEST
# =========================================

class UpdateProfileRequest(BaseModel):

    full_name: str = Field(
        min_length=2,
        max_length=100
    )

    gender: str = Field(
        max_length=30
    )

    semester: str = Field(
        max_length=20
    )

    university: str | None = Field(
        default=None,
        max_length=150
    )

    degree: str | None = Field(
        default=None,
        max_length=120
    )

    avatar: str | None = Field(
        default=None,
        max_length=MAX_AVATAR_LENGTH
    )


    # =====================================
    # REMOVE EXTRA SPACES
    # =====================================

    @field_validator(
        "full_name",
        "university",
        "degree",
        mode="before"
    )
    @classmethod
    def trim_text(cls, value):

        if isinstance(value, str):
            return value.strip()

        return value


    # =====================================
    # VALIDATE GENDER
    # =====================================

    @field_validator("gender")
    @classmethod
    def validate_gender(cls, value):

        allowed_values = {
            "",
            "Male",
            "Female"
        }

        if value not in allowed_values:
            raise ValueError(
                "Invalid gender selection."
            )

        return value


    # =====================================
    # VALIDATE SEMESTER
    # =====================================

    @field_validator("semester")
    @classmethod
    def validate_semester(cls, value):

        allowed_semesters = {
            "",
            "1st",
            "2nd",
            "3rd",
            "4th",
            "5th",
            "6th",
            "7th",
            "8th"
        }

        if value not in allowed_semesters:
            raise ValueError(
                "Invalid semester selection."
            )

        return value


    # =====================================
    # VALIDATE PROFILE PICTURE
    # =====================================

    @field_validator("avatar")
    @classmethod
    def validate_avatar(cls, value):

        if value is None:
            return None

        if not value.startswith(AVATAR_PREFIX):
            raise ValueError(
                "Invalid profile picture format."
            )

        try:

            encoded_image = value[
                len(AVATAR_PREFIX):
            ]

            image_bytes = base64.b64decode(
                encoded_image,
                validate=True
            )

            with Image.open(
                BytesIO(image_bytes),
                formats=["JPEG"]
            ) as image:

                if image.size != AVATAR_SIZE:
                    raise ValueError(
                        "Profile picture must be 256 x 256 pixels."
                    )

                # Re-encode the uploaded image

                output = BytesIO()

                image.convert("RGB").save(
                    output,
                    format="JPEG",
                    quality=88
                )

                safe_image = base64.b64encode(
                    output.getvalue()
                ).decode("ascii")

                return AVATAR_PREFIX + safe_image

        except (
            binascii.Error,
            OSError,
            Image.DecompressionBombError
        ) as error:

            raise ValueError(
                "Invalid or corrupted profile picture."
            ) from error

# =========================================
# PASSWORD VALIDATION
# =========================================

def validate_new_password(
    password: str
):

    if len(password) < 12:

        raise HTTPException(
            status_code=400,
            detail=(
                "Password must contain at least "
                "12 characters."
            )
        )

    if len(password.encode("utf-8")) > 72:

        raise HTTPException(
            status_code=400,
            detail=(
                "Password cannot exceed "
                "72 UTF-8 bytes."
            )
        )

    if not password.strip():

        raise HTTPException(
            status_code=400,
            detail=(
                "Password cannot contain only spaces."
            )
        )

# =========================================
# REGISTER USER
# =========================================

@router.post("/register")
async def register(
    data: RegisterRequest,
    db: AsyncSession = Depends(get_db)
):

    existing = await db.execute(
        select(User).where(
            User.email == data.email
        )
    )

    if existing.scalar_one_or_none():

        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    if len(data.password.encode("utf-8")) > 72:

        raise HTTPException(
            status_code=400,
            detail="Password cannot exceed 72 UTF-8 bytes."
    )
    
    user = User(
        email=data.email,
        hashed_password=hash_password(
            data.password
        )
    )

    db.add(user)

    await db.commit()

    await db.refresh(user)

    token = create_access_token(
    user.id,
    user.token_version
)

    return {
        "access_token": token,
        "token_type": "bearer"
    }


# =========================================
# LOGIN USER
# =========================================

@router.post("/login")
async def login(
    data: LoginRequest,
    db: AsyncSession = Depends(get_db)
):

    result = await db.execute(
        select(User).where(
            User.email == data.email
        )
    )

    user = result.scalar_one_or_none()

    if not user or not verify_password(
        data.password,
        user.hashed_password
    ):

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password"
        )

    token = create_access_token(
    user.id,
    user.token_version
)

    return {
        "access_token": token,
        "token_type": "bearer"
    }


# =========================================
# GET CURRENT USER PROFILE
# =========================================

@router.get(
    "/me",
    response_model=UserResponse
)
async def read_me(
    current_user: User = Depends(
        get_current_user
    )
):

    return current_user


# =========================================
# UPDATE CURRENT USER PROFILE
# =========================================

@router.put(
    "/me",
    response_model=UserResponse
)
async def update_profile(
    data: UpdateProfileRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    update_data = data.model_dump(
        exclude_unset=True
    )

    # Only update fields included in the request

    for field, value in update_data.items():

        if field in {
            "university",
            "degree"
        }:

            value = value or None

        setattr(
            current_user,
            field,
            value
        )

    db.add(current_user)

    await db.commit()

    await db.refresh(current_user)

    return current_user

# =========================================
# CHANGE ACCOUNT PASSWORD
# =========================================

@router.put("/change-password")
async def change_password(
    data: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    current_password = (
        data.current_password.get_secret_value()
    )

    new_password = (
        data.new_password.get_secret_value()
    )

    confirm_password = (
        data.confirm_password.get_secret_value()
    )


    # =====================================
    # VALIDATE NEW PASSWORD
    # =====================================

    validate_new_password(new_password)


    # =====================================
    # CHECK PASSWORD CONFIRMATION
    # =====================================

    if new_password != confirm_password:

        raise HTTPException(
            status_code=400,
            detail="New passwords do not match."
        )


    # =====================================
    # VERIFY CURRENT PASSWORD
    # =====================================

    original_hash = current_user.hashed_password

    original_version = current_user.token_version

    is_valid = await run_in_threadpool(
        verify_password,
        current_password,
        original_hash
    )

    if not is_valid:

        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect."
        )


    # =====================================
    # PREVENT PASSWORD REUSE
    # =====================================

    is_same_password = await run_in_threadpool(
        verify_password,
        new_password,
        original_hash
    )

    if is_same_password:

        raise HTTPException(
            status_code=400,
            detail=(
                "Your new password must be different "
                "from your current password."
            )
        )


    # =====================================
    # HASH NEW PASSWORD
    # =====================================

    new_hash = await run_in_threadpool(
        hash_password,
        new_password
    )


    # =====================================
    # LOCK AND REFRESH USER RECORD
    # =====================================

    result = await db.execute(
        select(User)
        .where(User.id == current_user.id)
        .with_for_update()
        .execution_options(
            populate_existing=True
        )
    )

    user = result.scalar_one_or_none()

    if (
        user is None
        or user.token_version != original_version
        or user.hashed_password != original_hash
    ):

        await db.rollback()

        raise HTTPException(
            status_code=409,
            detail=(
                "Your account was updated in another "
                "session. Please log in again."
            )
        )


    # =====================================
    # UPDATE PASSWORD AND SESSION VERSION
    # =====================================

    changed_at = datetime.now(timezone.utc)

    user.hashed_password = new_hash

    user.password_changed_at = changed_at

    user.token_version += 1


    # =====================================
    # GENERATE REPLACEMENT ACCESS TOKEN
    # =====================================

    new_token = create_access_token(
        user.id,
        user.token_version
    )


    # =====================================
    # SAVE CHANGES
    # =====================================

    await db.commit()


    # =====================================
    # RETURN RESPONSE
    # =====================================

    return {
        "message": (
            "Your password has been changed successfully."
        ),
        "access_token": new_token,
        "token_type": "bearer",
        "password_changed_at": changed_at
    }