from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import ensure_default_plans, require_roles
from app.db.session import get_db
from app.models.execution import Run
from app.models.user import Plan, User
from app.models.version import Version

router = APIRouter(prefix="/admin", tags=["Admin Operations"])


@router.get("/overview")
async def get_admin_overview(
    _admin: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    """Return real users, plans, and agent execution runs from PostgreSQL for AdminConsole."""
    await ensure_default_plans(db)
    await db.commit()

    users = list((await db.execute(select(User).order_by(User.created_at.desc()))).scalars().all())
    plans = list((await db.execute(select(Plan).order_by(Plan.price_cents.asc()))).scalars().all())
    runs = list(
        (
            await db.execute(
                select(Run)
                .options(selectinload(Run.version).selectinload(Version.project))
                .order_by(Run.created_at.desc())
                .limit(100)
            )
        )
        .scalars()
        .all()
    )

    return {
        "users": [
            {
                "id": str(u.id),
                "email": u.email,
                "full_name": u.full_name,
                "phone": u.phone,
                "role": u.role,
                "is_active": u.is_active,
                "is_verified": u.is_verified,
                "created_at": u.created_at.isoformat(),
            }
            for u in users
        ],
        "plans": [
            {
                "id": p.id,
                "name": p.name,
                "monthly_token_quota": p.monthly_token_quota,
                "max_projects": p.max_projects,
                "max_edits_per_month": p.max_edits_per_month,
                "price_cents": p.price_cents,
            }
            for p in plans
        ],
        "runs": [
            {
                "id": str(r.id),
                "agent": r.agent,
                "tokens_in": r.tokens_in,
                "tokens_out": r.tokens_out,
                "cost_usd": str(r.cost_usd),
                "ok": r.ok,
                "trace_id": r.trace_id,
                "version_n": r.version.n if r.version else None,
                "project_name": r.version.project.name if r.version and r.version.project else None,
                "created_at": r.created_at.isoformat(),
            }
            for r in runs
        ],
    }
