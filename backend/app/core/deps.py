import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Callable, Optional, Tuple

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import Plan, Subscription, UsageCounter, User


def extract_bearer_or_cookie_token(request: Request) -> Optional[str]:
    """Extract JWT access token from HttpOnly cookie or Authorization header."""
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1].strip()
    return token or None


async def get_optional_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """Return authenticated User if valid token is present, otherwise None."""
    token = extract_bearer_or_cookie_token(request)
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        return None
    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except ValueError:
        return None
    user = await db.get(User, user_id)
    if not user or not user.is_active:
        return None
    return user


async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> User:
    """Require an authenticated, active user from access_token cookie or Bearer header."""
    token = extract_bearer_or_cookie_token(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid.",
        )

    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identifier in token.",
        ) from exc

    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive.",
        )
    return user


def require_roles(*allowed_roles: str) -> Callable[..., User]:
    """FastAPI dependency enforcing RBAC role membership."""

    async def _role_guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return current_user

    return _role_guard


async def ensure_default_plans(db: AsyncSession) -> None:
    """Ensure baseline subscription tiers exist in the plans table."""
    defaults = [
        Plan(
            id="free_tier",
            name="Free Starter",
            monthly_token_quota=100_000,
            max_projects=2,
            max_edits_per_month=10,
            price_cents=0,
        ),
        Plan(
            id="pro_tier",
            name="Pro Merchant",
            monthly_token_quota=1_000_000,
            max_projects=10,
            max_edits_per_month=100,
            price_cents=2900,
        ),
        Plan(
            id="agency_tier",
            name="Agency Scale",
            monthly_token_quota=5_000_000,
            max_projects=50,
            max_edits_per_month=500,
            price_cents=7900,
        ),
    ]
    added = False
    for plan in defaults:
        if not await db.get(Plan, plan.id):
            db.add(plan)
            added = True
    if added:
        await db.flush()


async def get_or_create_active_subscription(
    db: AsyncSession, user_id: uuid.UUID
) -> Tuple[Subscription, Plan]:
    """Return user's active Subscription & Plan, provisioning free_tier if missing."""
    await ensure_default_plans(db)
    stmt = (
        select(Subscription)
        .where(Subscription.user_id == user_id, Subscription.status == "active")
        .order_by(Subscription.current_period_end.desc())
    )
    sub = (await db.execute(stmt)).scalars().first()
    if not sub:
        now = datetime.now(timezone.utc)
        sub = Subscription(
            user_id=user_id,
            plan_id="free_tier",
            status="active",
            current_period_start=now,
            current_period_end=now + timedelta(days=30),
        )
        db.add(sub)
        await db.commit()
        await db.refresh(sub)

    plan = await db.get(Plan, sub.plan_id)
    if not plan:
        plan = await db.get(Plan, "free_tier")
    return sub, plan


async def get_or_create_usage_counter(
    db: AsyncSession, user_id: uuid.UUID
) -> UsageCounter:
    """Fetch or create today's UsageCounter row for a user."""
    today = date.today()
    stmt = select(UsageCounter).where(
        UsageCounter.user_id == user_id,
        UsageCounter.period_date == today,
    )
    counter = (await db.execute(stmt)).scalar_one_or_none()
    if not counter:
        counter = UsageCounter(
            user_id=user_id,
            period_date=today,
            tokens_consumed=0,
            generations_count=0,
            edits_count=0,
        )
        db.add(counter)
        await db.commit()
        await db.refresh(counter)
    return counter
