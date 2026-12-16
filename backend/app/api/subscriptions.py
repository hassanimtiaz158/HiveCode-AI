from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import (
    ensure_default_plans,
    get_current_user,
    get_or_create_active_subscription,
    get_or_create_usage_counter,
)
from app.db.session import get_db
from app.models.user import Plan, Subscription, User

router = APIRouter(tags=["Subscriptions & Quotas"])

PLAN_METADATA: Dict[str, Dict[str, Any]] = {
    "free_tier": {
        "tagline": "Validate your first voice-built website at zero cost.",
        "badge": "Free Forever",
        "features": [
            "Up to 2 active website projects",
            "100,000 AI generation tokens / month",
            "10 surgical voice or text edits / month",
            "Sandbox build & Playwright verification",
            "Full version history & file explorer",
        ],
    },
    "pro_tier": {
        "tagline": "Built for growing shops, studios, and recurring deployments.",
        "badge": "Most Popular",
        "features": [
            "Up to 10 active website projects",
            "1,000,000 AI generation tokens / month",
            "100 surgical voice or text edits / month",
            "Priority GitHub MCP sync & rollback",
            "Priority Human Developer marketplace matching",
        ],
    },
    "agency_tier": {
        "tagline": "High-volume generation capacity for teams and digital studios.",
        "badge": "Scale",
        "features": [
            "Up to 50 active website projects",
            "5,000,000 AI generation tokens / month",
            "500 surgical voice or text edits / month",
            "Dedicated deployment workrooms & SLA",
            "Full Langfuse trace & ledger export",
        ],
    },
}


class CheckoutPlanRequest(BaseModel):
    plan_id: str = Field(..., min_length=1, max_length=50)
    payment_method: str = Field(default="card", max_length=50)


def _serialize_plan(p: Plan) -> Dict[str, Any]:
    meta = PLAN_METADATA.get(p.id, {})
    return {
        "id": p.id,
        "name": p.name,
        "monthly_token_quota": p.monthly_token_quota,
        "max_projects": p.max_projects,
        "max_edits_per_month": p.max_edits_per_month,
        "price_cents": p.price_cents,
        "tagline": meta.get("tagline", ""),
        "badge": meta.get("badge", ""),
        "features": meta.get("features", []),
    }


@router.get("/plans")
async def list_plans(db: AsyncSession = Depends(get_db)):
    """Publicly list configured subscription plans from PostgreSQL."""
    await ensure_default_plans(db)
    await db.commit()
    plans = list((await db.execute(select(Plan).order_by(Plan.price_cents.asc()))).scalars().all())
    return {"plans": [_serialize_plan(p) for p in plans]}


@router.get("/subscriptions/me")
async def get_my_subscription(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Fetch current user's active subscription, plan, and usage counter."""
    sub, plan = await get_or_create_active_subscription(db, user.id)
    counter = await get_or_create_usage_counter(db, user.id)
    return {
        "subscription": {
            "id": str(sub.id),
            "user_id": str(sub.user_id),
            "plan_id": sub.plan_id,
            "status": sub.status,
            "current_period_start": sub.current_period_start.isoformat(),
            "current_period_end": sub.current_period_end.isoformat(),
        },
        "plan": _serialize_plan(plan),
        "usage_counter": {
            "id": str(counter.id),
            "user_id": str(counter.user_id),
            "period_date": counter.period_date.isoformat(),
            "tokens_consumed": counter.tokens_consumed,
            "generations_count": counter.generations_count,
            "edits_count": counter.edits_count,
        },
    }


@router.post("/subscriptions/checkout")
async def checkout_subscription(
    body: CheckoutPlanRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Activate a selected subscription tier for the authenticated user."""
    await ensure_default_plans(db)
    plan = await db.get(Plan, body.plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Subscription plan not found")

    now = datetime.now(timezone.utc)
    existing_stmt = select(Subscription).where(
        Subscription.user_id == user.id,
        Subscription.status == "active",
    )
    for old_sub in (await db.execute(existing_stmt)).scalars().all():
        old_sub.status = "canceled"

    new_sub = Subscription(
        user_id=user.id,
        plan_id=plan.id,
        status="active",
        current_period_start=now,
        current_period_end=now + timedelta(days=30),
    )
    db.add(new_sub)
    await db.commit()
    await db.refresh(new_sub)

    return {
        "subscription": {
            "id": str(new_sub.id),
            "user_id": str(new_sub.user_id),
            "plan_id": new_sub.plan_id,
            "status": new_sub.status,
            "current_period_start": new_sub.current_period_start.isoformat(),
            "current_period_end": new_sub.current_period_end.isoformat(),
        },
        "plan": _serialize_plan(plan),
    }
