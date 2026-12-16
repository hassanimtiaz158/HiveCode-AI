import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import require_roles
from app.db.session import get_db
from app.models.ledger import LedgerEntry, Payment, Payout, PayoutPeriod
from app.models.user import User

router = APIRouter(tags=["Ledger & Payouts"])


@router.get("/ledger")
async def get_ledger_and_payouts(
    user: User = Depends(require_roles("admin", "developer")),
    db: AsyncSession = Depends(get_db),
):
    """Return double-entry ledger entries, escrow payments, and payouts (scoped for developers, full for admin)."""
    if user.role == "admin":
        entries = list(
            (await db.execute(select(LedgerEntry).order_by(LedgerEntry.created_at.desc()))).scalars().all()
        )
        payments = list(
            (await db.execute(select(Payment).order_by(Payment.created_at.desc()))).scalars().all()
        )
        payouts = list(
            (
                await db.execute(
                    select(Payout)
                    .options(selectinload(Payout.developer), selectinload(Payout.period))
                )
            )
            .scalars()
            .all()
        )
    else:
        entries = list(
            (
                await db.execute(
                    select(LedgerEntry)
                    .where(LedgerEntry.entity_id == user.id)
                    .order_by(LedgerEntry.created_at.desc())
                )
            )
            .scalars()
            .all()
        )
        payments = []
        payouts = list(
            (
                await db.execute(
                    select(Payout)
                    .where(Payout.developer_id == user.id)
                    .options(selectinload(Payout.developer), selectinload(Payout.period))
                )
            )
            .scalars()
            .all()
        )

    periods = list(
        (await db.execute(select(PayoutPeriod).order_by(PayoutPeriod.period_month.desc()))).scalars().all()
    )

    return {
        "ledger_entries": [
            {
                "id": str(e.id),
                "payment_id": str(e.payment_id) if e.payment_id else None,
                "account_type": e.account_type,
                "entity_id": str(e.entity_id),
                "debit_cents": e.debit_cents,
                "credit_cents": e.credit_cents,
                "reference_memo": e.reference_memo,
                "created_at": e.created_at.isoformat(),
            }
            for e in entries
        ],
        "payments": [
            {
                "id": str(p.id),
                "quote_id": str(p.quote_id),
                "amount_cents": p.amount_cents,
                "gateway_ref": p.gateway_ref,
                "status": p.status,
                "created_at": p.created_at.isoformat(),
            }
            for p in payments
        ],
        "payout_periods": [
            {
                "id": str(pp.id),
                "period_month": pp.period_month,
                "status": pp.status,
            }
            for pp in periods
        ],
        "payouts": [
            {
                "id": str(po.id),
                "period_id": str(po.period_id),
                "period_month": po.period.period_month if po.period else "",
                "developer_id": str(po.developer_id),
                "developer_name": po.developer.full_name if po.developer else "Developer",
                "total_cents": po.total_cents,
                "status": po.status,
                "paid_at": po.paid_at.isoformat() if po.paid_at else None,
            }
            for po in payouts
        ],
    }


@router.post("/payouts/{payout_id}/mark-paid")
async def mark_payout_paid(
    payout_id: str,
    _user: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
):
    try:
        pid = uuid.UUID(payout_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid payout_id UUID") from exc

    payout = await db.get(Payout, pid)
    if not payout:
        raise HTTPException(status_code=404, detail="Payout record not found")

    payout.status = "paid"
    payout.paid_at = datetime.now(timezone.utc)
    await db.commit()
    return {"status": "paid", "id": str(payout.id), "paid_at": payout.paid_at.isoformat()}
