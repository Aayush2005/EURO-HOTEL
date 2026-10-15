from __future__ import annotations

import json
from decimal import Decimal
from typing import Any, Literal

from asyncpg import Connection
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.auth.dependencies import require_roles
from app.db import get_db

# Basic tier: toggle room types / physical rooms and edit base price only.
# Booking + allocation engines already skip inactive types and out_of_service rooms,
# and read base_price at booking time — existing bookings keep their stored price.
router = APIRouter(prefix="/admin/rooms", tags=["admin-rooms"])

_MANAGERS = ["admin", "manager"]


class RoomTypeUpdate(BaseModel):
    base_price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    is_active: bool | None = None


class RoomUpdate(BaseModel):
    status: Literal["available", "out_of_service"]


@router.get("", response_model=list[dict])
async def list_room_types(
    _admin: dict[str, Any] = Depends(require_roles(_MANAGERS)),
    connection: Connection = Depends(get_db),
) -> list[dict]:
    """Every room type (including inactive) with its physical rooms."""
    rows = await connection.fetch(
        """
        SELECT
            rt.id, rt.name, rt.base_price, rt.tax_percent, rt.is_active,
            COALESCE(
                json_agg(
                    json_build_object(
                        'id', r.id, 'room_number', r.room_number,
                        'floor_number', r.floor_number, 'status', r.status,
                        -- Live/future bookings already assigned to this room
                        -- (expired pending holds excluded, same as booking_engine).
                        'upcoming_bookings', (
                            SELECT COUNT(DISTINCT b.id)
                            FROM hotel.booking_rooms br
                            JOIN hotel.bookings b ON b.id = br.booking_id
                            WHERE br.room_id = r.id
                              AND b.check_out > CURRENT_DATE
                              AND b.booking_status IN ('pending', 'confirmed', 'checked_in')
                              AND NOT (
                                  b.booking_status = 'pending'
                                  AND b.hold_expires_at IS NOT NULL
                                  AND b.hold_expires_at <= NOW()
                              )
                        )
                    ) ORDER BY r.room_number
                ) FILTER (WHERE r.id IS NOT NULL),
                '[]'
            )::text AS rooms
        FROM hotel.room_types rt
        LEFT JOIN hotel.rooms r ON r.room_type_id = rt.id
        GROUP BY rt.id
        ORDER BY rt.base_price
        """
    )
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "base_price": float(r["base_price"]),
            "tax_percent": float(r["tax_percent"]),
            "is_active": r["is_active"],
            "rooms": json.loads(r["rooms"]),
        }
        for r in rows
    ]


@router.patch("/types/{type_id}", response_model=dict)
async def update_room_type(
    type_id: int,
    payload: RoomTypeUpdate,
    _admin: dict[str, Any] = Depends(require_roles(_MANAGERS)),
    connection: Connection = Depends(get_db),
) -> dict:
    fields = payload.model_dump(exclude_unset=True, exclude_none=True)
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")

    row = await connection.fetchrow(
        """
        UPDATE hotel.room_types
        SET base_price = COALESCE($1, base_price),
            is_active  = COALESCE($2, is_active),
            updated_at = now()
        WHERE id = $3
        RETURNING id, base_price, is_active
        """,
        fields.get("base_price"),
        fields.get("is_active"),
        type_id,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Room type not found")
    return {"id": row["id"], "base_price": float(row["base_price"]), "is_active": row["is_active"]}


@router.patch("/{room_id}", response_model=dict)
async def update_room(
    room_id: int,
    payload: RoomUpdate,
    _admin: dict[str, Any] = Depends(require_roles(_MANAGERS)),
    connection: Connection = Depends(get_db),
) -> dict:
    # Admin UI warns (via upcoming_bookings) before this; existing bookings stay
    # assigned and must be reassigned from the bookings page.
    row = await connection.fetchrow(
        """
        UPDATE hotel.rooms
        SET status = $1, status_updated_at = now(), updated_at = now()
        WHERE id = $2
        RETURNING id, status
        """,
        payload.status,
        room_id,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Room not found")
    return dict(row)
