"""Pakistan Property AI Assistant chatbot routes."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_optional_current_user
from app.database import get_db
from app.models import ChatConversation, ChatMessage, User
from app.routers.properties import serialize_property
from app.schemas import ChatRequest, ChatResponse
from app.services.chatbot import handle_chat_turn

router = APIRouter(prefix="/api/chat", tags=["AI Property Assistant"])


@router.post("", response_model=ChatResponse)
async def chat_with_assistant(
    payload: ChatRequest,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    result = await handle_chat_turn(
        db,
        message=payload.message,
        conversation_id=payload.conversation_id,
        session_token=payload.session_token,
        user_id=current_user.id if current_user else None,
    )
    return ChatResponse(
        conversation_id=result["conversation_id"],
        reply=result["reply"],
        extracted_filters=result["extracted_filters"],
        missing_fields=result["missing_fields"],
        suggested_nearby=result["suggested_nearby"],
        properties=[serialize_property(p, db) for p in result["properties"]],
        llm_mode=result["llm_mode"],
    )


@router.get("/{conversation_id}")
def get_conversation_history(conversation_id: str, db: Session = Depends(get_db)):
    conv = db.query(ChatConversation).filter(ChatConversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    return {
        "conversation_id": conv.id,
        "context": conv.context_json,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "matched_property_ids": m.matched_property_ids,
                "extracted_filters": m.extracted_filters,
                "created_at": m.created_at,
            }
            for m in msgs
        ],
    }
