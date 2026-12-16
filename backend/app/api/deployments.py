import secrets
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import get_current_user, require_roles
from app.core.security import decode_access_token
from app.core.ws_manager import ws_manager
from app.db.session import get_db
from app.models.ledger import (
    DeploymentRequest,
    LedgerEntry,
    Payment,
    Payout,
    PayoutPeriod,
    Quote,
    WorkroomMessage,
)
from app.models.project import Message, Project
from app.models.user import DeveloperProfile, User
from app.models.version import Version

router = APIRouter(prefix="/deployments", tags=["Marketplace & Workroom"])


class CreateDeploymentRequest(BaseModel):
    project_id: str
    version_id: Optional[str] = None
    developer_id: Optional[str] = None
    target_domain: str = Field(default="custom-domain.pk", min_length=2, max_length=255)
    hosting_provider: str = Field(default="Vercel", min_length=2, max_length=100)
    notes: str = Field(default="", max_length=3000)


class AssignDeveloperRequest(BaseModel):
    developer_id: str


class WorkroomMessageCreateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)


class SubmitQuoteRequest(BaseModel):
    amount_cents: int = Field(..., ge=500, le=5_000_000)
    deliverables: str = Field(
        default="Production deployment, custom domain DNS & SSL setup.",
        min_length=3,
        max_length=2000,
    )
    estimated_hours: int = Field(default=4, ge=1, le=500)


class AcceptQuoteRequest(BaseModel):
    gateway_method: str = Field(default="Safepay Card", max_length=100)


class LiveUrlRequest(BaseModel):
    live_url: str = Field(..., min_length=5, max_length=500)


def _workroom_room(request_id: str) -> str:
    return f"workroom:{request_id}"


def _serialize_workroom_message(msg: WorkroomMessage) -> Dict[str, Any]:
    return {
        "id": str(msg.id),
        "request_id": str(msg.request_id),
        "sender_id": str(msg.sender_id) if msg.sender_id else None,
        "sender_name": msg.sender_name,
        "sender_role": msg.sender_role,
        "text": msg.text,
        "created_at": msg.created_at.isoformat(),
    }


def _serialize_deployment(req: DeploymentRequest) -> Dict[str, Any]:
    dev = req.assigned_developer
    dev_prof = dev.developer_profile if dev else None
    all_payments = [p for q in req.quotes for p in (q.payments or [])]
    latest_payment = sorted(all_payments, key=lambda x: x.created_at)[-1] if all_payments else None
    return {
        "id": str(req.id),
        "project_id": str(req.project_id),
        "project_name": req.project.name if req.project else "Website Project",
        "github_repo": req.project.github_repo if req.project else "",
        "version_id": str(req.version_id),
        "version_n": req.version.n if req.version else 1,
        "requester_id": str(req.requester_id) if req.requester_id else (str(req.project.owner_id) if req.project else None),
        "requester_name": req.requester.full_name if req.requester else None,
        "status": req.status,
        "assigned_developer_id": str(req.assigned_developer_id) if req.assigned_developer_id else None,
        "assigned_developer": (
            {
                "id": str(dev.id),
                "full_name": dev.full_name,
                "email": dev.email,
                "title": dev_prof.title if dev_prof else "Deployment Engineer",
            }
            if dev
            else None
        ),
        "chat_room_id": str(req.chat_room_id),
        "target_domain": req.target_domain,
        "hosting_provider": req.hosting_provider,
        "notes": req.notes,
        "live_url": req.live_url,
        "scoped_github_token_hint": req.scoped_github_token_hint,
        "created_at": req.created_at.isoformat(),
        "updated_at": req.updated_at.isoformat(),
        "quotes": [
            {
                "id": str(q.id),
                "request_id": str(q.request_id),
                "amount_cents": q.amount_cents,
                "currency": q.currency,
                "deliverables": q.deliverables,
                "estimated_hours": q.estimated_hours,
                "status": q.status,
                "created_at": q.created_at.isoformat(),
            }
            for q in sorted(req.quotes, key=lambda x: x.created_at)
        ],
        "payment": (
            {
                "id": str(latest_payment.id),
                "quote_id": str(latest_payment.quote_id),
                "request_id": str(req.id),
                "amount_cents": latest_payment.amount_cents,
                "gateway_ref": latest_payment.gateway_ref,
                "status": latest_payment.status,
                "created_at": latest_payment.created_at.isoformat(),
            }
            if latest_payment
            else None
        ),
        "workroom_messages": [
            _serialize_workroom_message(m)
            for m in sorted(req.workroom_messages, key=lambda x: x.created_at)
        ],
    }


async def _load_deployment(db: AsyncSession, req_id: uuid.UUID) -> Optional[DeploymentRequest]:
    stmt = (
        select(DeploymentRequest)
        .where(DeploymentRequest.id == req_id)
        .execution_options(populate_existing=True)
        .options(
            selectinload(DeploymentRequest.project),
            selectinload(DeploymentRequest.version),
            selectinload(DeploymentRequest.requester),
            selectinload(DeploymentRequest.assigned_developer).selectinload(User.developer_profile),
            selectinload(DeploymentRequest.quotes).selectinload(Quote.payments),
            selectinload(DeploymentRequest.workroom_messages),
        )
    )
    return (await db.execute(stmt)).scalar_one_or_none()


def _assert_ticket_access(user: User, req: DeploymentRequest) -> None:
    if user.role == "admin":
        return
    if user.role == "user" and req.project and req.project.owner_id == user.id:
        return
    if user.role == "developer" and req.assigned_developer_id == user.id:
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this deployment workroom.",
    )


@router.get("")
async def list_deployments(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List deployment requests strictly scoped to the signed-in user's role and identity."""
    stmt = select(DeploymentRequest).options(
        selectinload(DeploymentRequest.project),
        selectinload(DeploymentRequest.version),
        selectinload(DeploymentRequest.requester),
        selectinload(DeploymentRequest.assigned_developer).selectinload(User.developer_profile),
        selectinload(DeploymentRequest.quotes).selectinload(Quote.payments),
        selectinload(DeploymentRequest.workroom_messages),
    )

    if user.role == "user":
        stmt = stmt.join(Project, DeploymentRequest.project_id == Project.id).where(
            Project.owner_id == user.id
        )
    elif user.role == "developer":
        stmt = stmt.where(DeploymentRequest.assigned_developer_id == user.id)

    stmt = stmt.order_by(DeploymentRequest.updated_at.desc())
    rows = list((await db.execute(stmt)).scalars().unique().all())
    return {"deployments": [_serialize_deployment(r) for r in rows]}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_deployment_request(
    body: CreateDeploymentRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a real deployment ticket for a project version and optional real developer."""
    if user.role not in ("user", "admin"):
        raise HTTPException(status_code=403, detail="Only website owners or admins can request deployment.")

    try:
        pid = uuid.UUID(body.project_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid project_id UUID") from exc

    project = await db.get(Project, pid)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if user.role == "user" and project.owner_id != user.id:
        raise HTTPException(status_code=403, detail="You do not own this project.")

    # Resolve target version (explicit version_id or latest project version)
    version: Optional[Version] = None
    if body.version_id:
        try:
            vid = uuid.UUID(body.version_id)
            version = await db.get(Version, vid)
        except ValueError:
            version = None
    if not version or version.project_id != project.id:
        ver_stmt = (
            select(Version)
            .where(Version.project_id == project.id)
            .order_by(Version.n.desc())
        )
        version = (await db.execute(ver_stmt)).scalars().first()

    if not version:
        raise HTTPException(
            status_code=400,
            detail="Generate at least one project version in AI Studio before requesting deployment.",
        )

    assigned_dev: Optional[User] = None
    if body.developer_id:
        try:
            dev_uuid = uuid.UUID(body.developer_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid developer_id UUID") from exc
        assigned_dev = await db.get(User, dev_uuid)
        if not assigned_dev or assigned_dev.role != "developer" or not assigned_dev.is_active:
            raise HTTPException(status_code=404, detail="Selected developer account not found or inactive.")

    token_hint = (
        f"ghs_ro_{secrets.token_hex(3)}...{secrets.token_hex(2)} (Read-only, 4h TTL)"
        if assigned_dev
        else None
    )

    req = DeploymentRequest(
        project_id=project.id,
        version_id=version.id,
        requester_id=user.id,
        status="assigned" if assigned_dev else "pending_assignment",
        assigned_developer_id=assigned_dev.id if assigned_dev else None,
        target_domain=body.target_domain.strip(),
        hosting_provider=body.hosting_provider.strip(),
        notes=body.notes.strip() or "Please configure custom domain, SSL certificate, and production build.",
        scoped_github_token_hint=token_hint,
    )
    db.add(req)
    await db.flush()

    intro_text = (
        f"Requested deployment for {project.name} (v{version.n}) on {req.target_domain} ({req.hosting_provider})."
    )
    if assigned_dev:
        intro_text += f" Assigned directly to {assigned_dev.full_name}."

    db.add(
        WorkroomMessage(
            request_id=req.id,
            sender_id=user.id,
            sender_name=user.full_name,
            sender_role=user.role,
            text=intro_text,
        )
    )
    db.add(
        Message(
            project_id=project.id,
            role="system",
            kind="chat",
            content=f"Deployment ticket {str(req.id)[:8]} opened for v{version.n}"
            + (f" with developer {assigned_dev.full_name}." if assigned_dev else " (pending assignment)."),
        )
    )
    await db.commit()

    full_req = await _load_deployment(db, req.id)
    return {"deployment": _serialize_deployment(full_req)}


@router.get("/{request_id}")
async def get_deployment_detail(
    request_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid request_id UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")
    _assert_ticket_access(user, req)
    return {"deployment": _serialize_deployment(req)}


@router.post("/{request_id}/assign")
async def assign_developer_to_request(
    request_id: str,
    body: AssignDeveloperRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
        dev_id = uuid.UUID(body.developer_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")

    is_owner = user.role == "user" and req.project and req.project.owner_id == user.id
    if user.role != "admin" and not is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the project owner or a platform admin can assign a developer.",
        )

    if req.status not in ("pending_assignment", "assigned"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Developer cannot be reassigned once quotes or escrow are underway.",
        )

    dev = await db.get(User, dev_id)
    if not dev or dev.role != "developer" or not dev.is_active or not dev.is_verified:
        raise HTTPException(status_code=404, detail="Active verified developer account not found")

    req.assigned_developer_id = dev.id
    req.status = "assigned"
    req.scoped_github_token_hint = f"ghs_ro_{secrets.token_hex(3)}...{secrets.token_hex(2)} (Read-only, 4h TTL)"

    msg = WorkroomMessage(
        request_id=req.id,
        sender_id=user.id,
        sender_name="Platform Admin" if user.role == "admin" else user.full_name,
        sender_role=user.role,
        text=f"Assigned {dev.full_name} to this ticket and issued a 4-hour read-only GitHub token.",
    )
    db.add(msg)
    await db.commit()

    refreshed = await _load_deployment(db, req.id)
    serialized = _serialize_deployment(refreshed)
    await ws_manager.broadcast_to_project(_workroom_room(request_id), {"event": "deployment_updated", "deployment": serialized})
    return {"deployment": serialized}


@router.post("/{request_id}/messages", status_code=status.HTTP_201_CREATED)
async def send_workroom_message(
    request_id: str,
    body: WorkroomMessageCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid request_id UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")
    _assert_ticket_access(user, req)

    msg = WorkroomMessage(
        request_id=req.id,
        sender_id=user.id,
        sender_name=user.full_name,
        sender_role=user.role,
        text=body.text.strip(),
    )
    db.add(msg)
    req.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(msg)

    msg_data = _serialize_workroom_message(msg)
    await ws_manager.broadcast_to_project(
        _workroom_room(request_id),
        {"event": "workroom_message", "message": msg_data},
    )
    return {"message": msg_data}


@router.websocket("/{request_id}/ws")
async def workroom_websocket(websocket: WebSocket, request_id: str):
    """Real-time WebSocket stream for shared owner <-> developer workroom chat and ticket state updates."""
    token = websocket.cookies.get("access_token")
    if not token:
        await websocket.close(code=4401)
        return
    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        await websocket.close(code=4401)
        return

    room = _workroom_room(request_id)
    await ws_manager.connect(websocket, room)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, room)
    except Exception:
        ws_manager.disconnect(websocket, room)


@router.post("/{request_id}/quotes", status_code=status.HTTP_201_CREATED)
async def submit_quote(
    request_id: str,
    body: SubmitQuoteRequest,
    user: User = Depends(require_roles("developer", "admin")),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid request_id UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")
    _assert_ticket_access(user, req)

    for q in req.quotes:
        if q.status == "submitted":
            q.status = "expired"

    quote = Quote(
        request_id=req.id,
        amount_cents=body.amount_cents,
        currency="USD",
        deliverables=body.deliverables.strip(),
        estimated_hours=body.estimated_hours,
        status="submitted",
    )
    db.add(quote)
    req.status = "quoted"

    db.add(
        WorkroomMessage(
            request_id=req.id,
            sender_id=user.id,
            sender_name=user.full_name,
            sender_role=user.role,
            text=f"Submitted a quote for ${body.amount_cents / 100:.2f} USD: {quote.deliverables}",
        )
    )
    await db.commit()

    refreshed = await _load_deployment(db, req.id)
    serialized = _serialize_deployment(refreshed)
    await ws_manager.broadcast_to_project(_workroom_room(request_id), {"event": "deployment_updated", "deployment": serialized})
    return {"deployment": serialized}


@router.post("/{request_id}/quotes/{quote_id}/accept")
async def accept_and_pay_quote(
    request_id: str,
    quote_id: str,
    body: AcceptQuoteRequest,
    user: User = Depends(require_roles("user", "admin")),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
        qid = uuid.UUID(quote_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")
    _assert_ticket_access(user, req)

    quote = next((q for q in req.quotes if q.id == qid), None)
    if not quote or quote.status != "submitted":
        raise HTTPException(status_code=400, detail="Submitted quote not found")

    quote.status = "accepted"
    req.status = "in_progress"

    gateway_slug = body.gateway_method.upper().replace(" ", "-")
    gateway_ref = f"{gateway_slug}-{secrets.token_hex(3).upper()}"
    payment = Payment(
        quote_id=quote.id,
        amount_cents=quote.amount_cents,
        gateway_ref=gateway_ref,
        status="held",
    )
    db.add(payment)
    await db.flush()

    platform_entity = uuid.UUID("00000000-0000-0000-0000-000000000001")
    db.add(
        LedgerEntry(
            payment_id=payment.id,
            account_type="user_escrow",
            entity_id=user.id,
            debit_cents=quote.amount_cents,
            credit_cents=0,
            reference_memo=f"Escrow deposit via {body.gateway_method} for {str(req.id)[:8]} ({req.project.name})",
        )
    )
    db.add(
        LedgerEntry(
            payment_id=payment.id,
            account_type="escrow_holding",
            entity_id=platform_entity,
            debit_cents=0,
            credit_cents=quote.amount_cents,
            reference_memo=f"Escrow holding for {str(req.id)[:8]} ({req.project.name})",
        )
    )
    db.add(
        WorkroomMessage(
            request_id=req.id,
            sender_id=None,
            sender_name="Escrow System",
            sender_role="system",
            text=f"Payment of ${quote.amount_cents / 100:.2f} held in escrow ({gateway_ref}). Deployment is now in progress.",
        )
    )
    await db.commit()

    refreshed = await _load_deployment(db, req.id)
    serialized = _serialize_deployment(refreshed)
    await ws_manager.broadcast_to_project(_workroom_room(request_id), {"event": "deployment_updated", "deployment": serialized})
    return {"deployment": serialized}


@router.post("/{request_id}/quotes/{quote_id}/reject")
async def reject_quote(
    request_id: str,
    quote_id: str,
    user: User = Depends(require_roles("user", "admin")),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
        qid = uuid.UUID(quote_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")
    _assert_ticket_access(user, req)

    quote = next((q for q in req.quotes if q.id == qid), None)
    if not quote:
        raise HTTPException(status_code=404, detail="Quote not found")

    quote.status = "rejected"
    req.status = "assigned" if req.assigned_developer_id else "pending_assignment"
    db.add(
        WorkroomMessage(
            request_id=req.id,
            sender_id=user.id,
            sender_name=user.full_name,
            sender_role=user.role,
            text=f"Rejected quote (${quote.amount_cents / 100:.2f}). Please submit an updated quote.",
        )
    )
    await db.commit()

    refreshed = await _load_deployment(db, req.id)
    serialized = _serialize_deployment(refreshed)
    await ws_manager.broadcast_to_project(_workroom_room(request_id), {"event": "deployment_updated", "deployment": serialized})
    return {"deployment": serialized}


@router.post("/{request_id}/live-url")
async def post_live_url(
    request_id: str,
    body: LiveUrlRequest,
    user: User = Depends(require_roles("developer", "admin")),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid request_id UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")
    _assert_ticket_access(user, req)

    req.live_url = body.live_url.strip()
    db.add(
        WorkroomMessage(
            request_id=req.id,
            sender_id=user.id,
            sender_name=user.full_name,
            sender_role=user.role,
            text=f"Deployment complete! Live preview & SSL ready at {req.live_url}. Please inspect and confirm.",
        )
    )
    await db.commit()

    refreshed = await _load_deployment(db, req.id)
    serialized = _serialize_deployment(refreshed)
    await ws_manager.broadcast_to_project(_workroom_room(request_id), {"event": "deployment_updated", "deployment": serialized})
    return {"deployment": serialized}


@router.post("/{request_id}/confirm-live")
async def confirm_live_deployment(
    request_id: str,
    user: User = Depends(require_roles("user", "admin")),
    db: AsyncSession = Depends(get_db),
):
    try:
        rid = uuid.UUID(request_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid request_id UUID") from exc

    req = await _load_deployment(db, rid)
    if not req:
        raise HTTPException(status_code=404, detail="Deployment request not found")
    _assert_ticket_access(user, req)

    if req.status == "live_confirmed":
        return {"deployment": _serialize_deployment(req)}

    held_payments = [p for q in req.quotes for p in q.payments if p.status == "held"]
    payment = held_payments[-1] if held_payments else None
    accepted_quote = next((q for q in req.quotes if q.status == "accepted"), None)
    amount = payment.amount_cents if payment else (accepted_quote.amount_cents if accepted_quote else 4500)
    commission = round(amount * 0.2)
    dev_net = amount - commission

    live_url = req.live_url or (f"https://{req.target_domain}" if req.target_domain else None)
    req.status = "live_confirmed"
    req.live_url = live_url
    if req.project and live_url:
        req.project.live_url = live_url

    if payment:
        payment.status = "released"

    platform_entity = uuid.UUID("00000000-0000-0000-0000-000000000001")
    treasury_entity = uuid.UUID("00000000-0000-0000-0000-000000000002")
    dev_id = req.assigned_developer_id or user.id

    db.add(
        LedgerEntry(
            payment_id=payment.id if payment else None,
            account_type="escrow_holding",
            entity_id=platform_entity,
            debit_cents=amount,
            credit_cents=0,
            reference_memo=f"Escrow released upon live confirmation ({str(req.id)[:8]})",
        )
    )
    db.add(
        LedgerEntry(
            payment_id=payment.id if payment else None,
            account_type="platform_commission",
            entity_id=treasury_entity,
            debit_cents=0,
            credit_cents=commission,
            reference_memo=f"20% platform commission on {str(req.id)[:8]}",
        )
    )
    db.add(
        LedgerEntry(
            payment_id=payment.id if payment else None,
            account_type="developer_payable",
            entity_id=dev_id,
            debit_cents=0,
            credit_cents=dev_net,
            reference_memo=f"80% net developer earnings ({str(req.id)[:8]})",
        )
    )

    if req.assigned_developer_id:
        prof = await db.get(DeveloperProfile, req.assigned_developer_id)
        if prof:
            prof.completed_deployments += 1

        period_month = datetime.now(timezone.utc).strftime("%Y-%m")
        period = (
            await db.execute(
                select(PayoutPeriod)
                .where(PayoutPeriod.period_month == period_month, PayoutPeriod.status == "open")
                .order_by(PayoutPeriod.id.desc())
            )
        ).scalars().first()
        if not period:
            period = PayoutPeriod(period_month=period_month, status="open")
            db.add(period)
            await db.flush()

        payout = (
            await db.execute(
                select(Payout).where(
                    Payout.period_id == period.id,
                    Payout.developer_id == req.assigned_developer_id,
                    Payout.status == "pending",
                )
            )
        ).scalars().first()
        if payout:
            payout.total_cents += dev_net
        else:
            db.add(
                Payout(
                    period_id=period.id,
                    developer_id=req.assigned_developer_id,
                    total_cents=dev_net,
                    status="pending",
                )
            )

    db.add(
        WorkroomMessage(
            request_id=req.id,
            sender_id=None,
            sender_name="Escrow System",
            sender_role="system",
            text=f"Client confirmed live site! Released ${dev_net / 100:.2f} to developer and ${commission / 100:.2f} platform fee.",
        )
    )
    await db.commit()

    refreshed = await _load_deployment(db, req.id)
    serialized = _serialize_deployment(refreshed)
    await ws_manager.broadcast_to_project(_workroom_room(request_id), {"event": "deployment_updated", "deployment": serialized})
    return {"deployment": serialized}
