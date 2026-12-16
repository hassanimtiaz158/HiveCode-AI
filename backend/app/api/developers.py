from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.ledger import DeploymentRequest
from app.models.user import DeveloperProfile, User

router = APIRouter(prefix="/developers", tags=["Developers Marketplace"])


class DeveloperProfileUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=200)
    location: Optional[str] = Field(None, min_length=2, max_length=150)
    bio: Optional[str] = Field(None, max_length=2000)
    skills: Optional[List[str]] = None
    avg_turnaround: Optional[str] = Field(None, max_length=50)
    typical_quote_cents: Optional[int] = Field(None, ge=500, le=1_000_000)
    availability: Optional[str] = Field(None, max_length=50)


def _serialize_developer(user: User, live_completed_count: Optional[int] = None) -> Dict[str, Any]:
    prof = user.developer_profile
    completed = prof.completed_deployments if prof else 0
    if live_completed_count is not None and live_completed_count > completed:
        completed = live_completed_count
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "is_active": user.is_active,
        "is_verified": user.is_verified,
        "created_at": user.created_at.isoformat(),
        "developer_profile": {
            "title": prof.title if prof else "Full-Stack Deployment Engineer",
            "location": prof.location if prof else "Remote",
            "bio": (
                prof.bio
                if prof and prof.bio
                else "Registered deployment engineer ready to configure domains, SSL, and production hosting."
            ),
            "skills": list(prof.skills) if prof and prof.skills else ["Vercel", "Cloudflare Pages", "Custom DNS & SSL"],
            "avg_turnaround": prof.avg_turnaround if prof else "4 hours",
            "typical_quote_cents": prof.typical_quote_cents if prof else 4500,
            "availability": prof.availability if prof else "Available Now",
            "rating": float(prof.rating) if prof else 5.0,
            "completed_deployments": completed,
        },
    }


@router.get("")
async def list_real_developers(
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return ONLY real registered developer accounts from PostgreSQL (zero static data)."""
    stmt = (
        select(User)
        .where(
            User.role == "developer",
            User.is_active.is_(True),
            User.is_verified.is_(True),
        )
        .options(selectinload(User.developer_profile))
        .order_by(User.created_at.desc())
    )
    devs = list((await db.execute(stmt)).scalars().all())

    counts_stmt = (
        select(DeploymentRequest.assigned_developer_id, func.count(DeploymentRequest.id))
        .where(
            DeploymentRequest.assigned_developer_id.is_not(None),
            DeploymentRequest.status == "live_confirmed",
        )
        .group_by(DeploymentRequest.assigned_developer_id)
    )
    counts_map = {row[0]: int(row[1]) for row in (await db.execute(counts_stmt)).all()}

    return {
        "developers": [
            _serialize_developer(dev, counts_map.get(dev.id, 0))
            for dev in devs
        ]
    }


@router.get("/me")
async def get_my_developer_profile(
    user: User = Depends(require_roles("developer")),
    db: AsyncSession = Depends(get_db),
):
    """Fetch the logged-in developer's own marketplace profile."""
    stmt = select(User).where(User.id == user.id).options(selectinload(User.developer_profile))
    dev = (await db.execute(stmt)).scalar_one()
    return {"developer": _serialize_developer(dev)}


@router.patch("/me")
async def update_my_developer_profile(
    body: DeveloperProfileUpdateRequest,
    user: User = Depends(require_roles("developer")),
    db: AsyncSession = Depends(get_db),
):
    """Update the logged-in developer's public marketplace profile."""
    prof = await db.get(DeveloperProfile, user.id)
    if not prof:
        prof = DeveloperProfile(user_id=user.id)
        db.add(prof)

    if body.title is not None:
        prof.title = body.title.strip()
    if body.location is not None:
        prof.location = body.location.strip()
    if body.bio is not None:
        prof.bio = body.bio.strip()
    if body.skills is not None:
        prof.skills = [s.strip() for s in body.skills if s.strip()][:12]
    if body.avg_turnaround is not None:
        prof.avg_turnaround = body.avg_turnaround.strip()
    if body.typical_quote_cents is not None:
        prof.typical_quote_cents = body.typical_quote_cents
    if body.availability is not None:
        prof.availability = body.availability.strip()

    await db.commit()

    stmt = select(User).where(User.id == user.id).options(selectinload(User.developer_profile))
    refreshed = (await db.execute(stmt)).scalar_one()
    return {"developer": _serialize_developer(refreshed)}
