from fastapi import HTTPException
from app.models import Order

WORKFLOW_STAGES = [
    "order_received",
    "payment_pending",
    "artwork_review",
    "customer_artwork_approval",
    "production_queue",
    "printing",
    "quality_control",
    "packaging",
    "ready_for_dispatch",
    "shipped",
    "delivered",
    "completed",
    "cancelled",
]

MANUFACTURING_STAGES = {
    "production_queue",
    "printing",
    "quality_control",
    "packaging",
    "ready_for_dispatch",
    "shipped",
    "delivered",
    "completed",
}


def validate_stage_transition(order: Order, target_stage: str) -> None:
    if target_stage not in WORKFLOW_STAGES:
        raise HTTPException(status_code=400, detail=f"Invalid workflow stage: {target_stage}")

    if target_stage in MANUFACTURING_STAGES:
        # Enforce Business Rule 8 & 9: payment/approval + artwork approval before manufacturing
        payment_ok = order.payment_status in {"paid", "authorized"} or order.payment_method in {"cod", "bank_transfer"}
        if not payment_ok:
            raise HTTPException(
                status_code=400,
                detail="Cannot move order to production before payment is confirmed or approved.",
            )
        has_custom_items = any(item.customization and item.customization.artwork_file_id for item in order.items)
        if has_custom_items and not order.artwork_approved:
            raise HTTPException(
                status_code=400,
                detail="Cannot move order to production until customer artwork is approved.",
            )
