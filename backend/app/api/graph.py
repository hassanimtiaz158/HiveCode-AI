from typing import Any, Dict, Optional
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field

from app.core.ws_manager import ws_manager
from app.orchestrator.service import (
    get_project_graph_state,
    invoke_project_graph,
    resume_project_graph,
)

router = APIRouter(prefix="/projects/{project_id}/graph", tags=["LangGraph Orchestrator"])


class GraphInvokeRequest(BaseModel):
    user_prompt: str = Field(..., description="User's spoken or text prompt")
    thread_id: Optional[str] = Field(None, description="Optional custom thread ID")


class GraphResumeRequest(BaseModel):
    thread_id: str = Field(..., description="Thread ID paused by an interrupt")
    answers: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Answers to questions")
    confirmed: Optional[bool] = Field(None, description="Confirmation flag for requirements")


@router.post("/invoke", summary="Invoke or Start Project State Graph")
async def invoke_graph_endpoint(project_id: str, req: GraphInvokeRequest):
    """Dispatches user prompt to LangGraph state machine."""
    try:
        result = await invoke_project_graph(
            project_id=project_id,
            user_prompt=req.user_prompt,
            thread_id=req.thread_id,
        )
        return {"status": "success", "state": result}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"LangGraph execution error: {str(exc)}",
        )


@router.post("/resume", summary="Resume Paused Graph Thread")
async def resume_graph_endpoint(project_id: str, req: GraphResumeRequest):
    """Resumes an interrupted graph thread with user answers."""
    try:
        payload = {"answers": req.answers}
        if req.confirmed is not None:
            payload["confirmed"] = req.confirmed
            
        result = await resume_project_graph(
            thread_id=req.thread_id,
            resume_payload=payload,
            project_id=project_id,
        )
        return {"status": "resumed", "state": result}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Graph resume error: {str(exc)}",
        )


@router.get("/state", summary="Get Current Graph Thread State")
async def get_graph_state_endpoint(project_id: str, thread_id: str):
    """Retrieves current execution snapshot from checkpointer."""
    state = await get_project_graph_state(thread_id=thread_id)
    if not state:
        raise HTTPException(status_code=404, detail="Graph thread not found")
    return {"status": "success", "snapshot": state}


class ClarifyAnswerRequest(BaseModel):
    thread_id: Optional[str] = Field(None, description="Thread ID paused by clarifier")
    answers: Dict[str, Any] = Field(..., description="User selected answers to questions")


@router.post("/clarify/answer", summary="Submit Clarification Answers")
async def clarify_answer_endpoint(project_id: str, req: ClarifyAnswerRequest):
    """Submits answers to clarifier interview questions and resumes state graph."""
    tid = req.thread_id or f"proj_{project_id}"
    try:
        result = await resume_project_graph(
            thread_id=tid,
            resume_payload={"answers": req.answers},
            project_id=project_id,
        )
        return {"status": "success", "state": result}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Clarifier answer submission error: {str(exc)}",
        )


@router.websocket("/ws")
async def project_graph_ws(websocket: WebSocket, project_id: str):
    """
    WebSocket streaming endpoint for real-time file generation progress (Phase 10).
    Streams events: file_generation_started, file_generation_completed, generation_finished.
    """
    await ws_manager.connect(websocket, project_id)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, project_id)
    except Exception:
        ws_manager.disconnect(websocket, project_id)
