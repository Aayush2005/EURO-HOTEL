"""Read-only inbox for the public lead forms (table reservations + contact messages).

Basic tier: view only. Confirming/declining table requests is an advanced feature.
"""
from __future__ import annotations

from typing import Any

from asyncpg import Connection
from fastapi import APIRouter, Depends

from app.auth.dependencies import require_roles
from app.db import get_db

router = APIRouter(prefix="/admin/enquiries", tags=["admin-enquiries"])

# ponytail: fixed 200-row cap per list, add pagination when the inbox outgrows it.
_LIMIT = 200


def _serialize(row: Any) -> dict:
    return {k: (v.isoformat() if hasattr(v, "isoformat") else v) for k, v in dict(row).items()}


@router.get("", response_model=dict)
async def list_enquiries(
    _admin: dict[str, Any] = Depends(require_roles(["admin", "manager", "receptionist"])),
    connection: Connection = Depends(get_db),
) -> dict:
    tables = await connection.fetch(
        f"""
        SELECT id, name, email, phone, guests, reserve_date, reserve_time,
               special_requests, status, created_at
        FROM hotel.table_reservations
        ORDER BY reserve_date DESC, reserve_time DESC
        LIMIT {_LIMIT}
        """
    )
    messages = await connection.fetch(
        f"""
        SELECT id, name, email, phone, message, created_at
        FROM hotel.contact_messages
        ORDER BY created_at DESC
        LIMIT {_LIMIT}
        """
    )
    return {
        "table_reservations": [_serialize(r) for r in tables],
        "contact_messages": [_serialize(r) for r in messages],
    }
