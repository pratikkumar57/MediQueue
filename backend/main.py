from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from db import get_db_connection, is_db_configured
from prescriptions import router as prescriptions_router
from security_and_geo import (
    get_admin_passcode,
    HOSPITAL_LOCATIONS,
    create_token,
    get_hospital_geo,
    require_role,
)

app = FastAPI(title="MediQueue API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    role: str = "PATIENT"
    identifier: str = "patient"
    passcode: str | None = None
    hospital_id: str = "h1"
    doctor_id: str = "d1"


class WalkInTokenRequest(BaseModel):
    hospital_id: str
    doctor_id: str
    patient_name: str
    phone: str | None = None


class HospitalPaymentConfigRequest(BaseModel):
    upi_id: str | None = None
    qr_image_url: str | None = None
    payment_modes: list[str] = ["CASH_COUNTER"]
    consultation_fee_inr: int = 0

class BookTokenRequest(BaseModel):
    hospital_id: str
    doctor_id: str
    patient_name: str
    phone: str | None = None
    age: int | None = None
    gender: str | None = None
    chief_complaint: str | None = None
    visit_type: str = "NEW"
    payment_mode: str = "CASH_COUNTER"
    payment_ref: str | None = None


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "database_url_configured": is_db_configured(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/auth/login")
def auth_login(payload: LoginRequest) -> dict[str, Any]:
    role = payload.role.strip().upper()
    if role == "ADMIN":
        if payload.passcode != get_admin_passcode():
            raise HTTPException(status_code=401, detail="Invalid admin passcode")
        subject = payload.identifier.strip() or "opd-admin"
    elif role == "PATIENT":
        subject = payload.identifier.strip() or "patient"
    else:
        raise HTTPException(status_code=400, detail="Role must be ADMIN or PATIENT")

    token = create_token(subject=subject, role=role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": role,
        "subject": subject,
        "hospital_id": payload.hospital_id.strip() or "h1",
        "doctor_id": payload.doctor_id.strip() or "d1",
    }


@app.get("/hospitals")
def list_hospitals() -> list[dict[str, Any]]:
    with get_db_connection() as conn:
        hospitals = conn.execute(
            """
            SELECT id, name, state, city, address, partner_verified, rating
            FROM hospitals
            ORDER BY id
            """
        ).fetchall()
        doctors = conn.execute(
            """
            SELECT id, hospital_id, name, specialty, room, fee, avg_mins, current_token, queue_ahead
            FROM doctors
            ORDER BY id
            """
        ).fetchall()

    doctors_by_hospital: dict[str, list[dict[str, Any]]] = {}
    for doc in doctors:
        doctors_by_hospital.setdefault(doc["hospital_id"], []).append(doc)

    result: list[dict[str, Any]] = []
    for hosp in hospitals:
        geo = get_hospital_geo(hosp["id"]) or {}
        item = dict(hosp)
        item["address"] = item.get("address") or geo.get("address")
        item["latitude"] = geo.get("latitude")
        item["longitude"] = geo.get("longitude")
        item["doctors"] = doctors_by_hospital.get(hosp["id"], [])
        result.append(item)
    return result


@app.get("/tokens")
def list_tokens(hospital_id: str | None = None, doctor_id: str | None = None) -> list[dict[str, Any]]:
    query = """
        SELECT id, code, hospital_id, doctor_id, patient_name, estimated_wait_mins, status, booked_at
        FROM tokens
        WHERE 1=1
    """
    params: list[Any] = []
    if hospital_id:
        query += " AND hospital_id = %s"
        params.append(hospital_id)
    if doctor_id:
        query += " AND doctor_id = %s"
        params.append(doctor_id)
    query += " ORDER BY booked_at DESC"

    with get_db_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    return [dict(r) for r in rows]


@app.post("/tokens/book")
def book_token(payload: BookTokenRequest) -> dict[str, Any]:
    mode = (payload.payment_mode or "CASH_COUNTER").strip().upper()
    ref = (payload.payment_ref or "").strip() or None
    if mode == "UPI_QR" and not ref:
        raise HTTPException(status_code=400, detail="payment_ref (UTR) is required for UPI_QR")
    payment_status = "PENDING_VERIFICATION" if mode == "UPI_QR" else "CASH_COUNTER"
    with get_db_connection() as conn:
        if ref:
            dup = conn.execute("SELECT 1 FROM tokens WHERE payment_ref = %s", (ref,)).fetchone()
            if dup:
                raise HTTPException(status_code=409, detail="Duplicate payment reference")
        doctor = conn.execute(
            """
            SELECT id, hospital_id, avg_mins, current_token, queue_ahead
            FROM doctors
            WHERE id = %s AND hospital_id = %s
            """,
            (payload.doctor_id, payload.hospital_id),
        ).fetchone()
        if not doctor:
            raise HTTPException(status_code=404, detail="Doctor not found for this hospital")

        next_num = int(doctor["current_token"]) + int(doctor["queue_ahead"]) + 1
        token_id = f"t-{uuid4().hex[:8]}"
        code = f"MQ-{next_num}"
        wait_mins = (int(doctor["queue_ahead"]) + 1) * int(doctor["avg_mins"])

        token_row = conn.execute(
            """
            INSERT INTO tokens (id, code, hospital_id, doctor_id, patient_name, estimated_wait_mins, status)
            VALUES (%s, %s, %s, %s, %s, %s, 'WAITING')
            RETURNING id, code, hospital_id, doctor_id, patient_name, estimated_wait_mins, status, booked_at
            """,
            (
                token_id,
                code,
                payload.hospital_id,
                payload.doctor_id,
                payload.patient_name.strip(),
                wait_mins,
            ),
        ).fetchone()

        conn.execute(
            """
            UPDATE doctors
            SET queue_ahead = queue_ahead + 1
            WHERE id = %s AND hospital_id = %s
            """,
            (payload.doctor_id, payload.hospital_id),
        )

    return dict(token_row)


@app.post("/queue/{hospital_id}/{doctor_id}/next")
def advance_queue(
    hospital_id: str,
    doctor_id: str,
    _admin: dict[str, Any] = Depends(require_role("ADMIN")),
) -> dict[str, Any]:
    with get_db_connection() as conn:
        doctor = conn.execute(
            """
            SELECT id, hospital_id, current_token, queue_ahead
            FROM doctors
            WHERE id = %s AND hospital_id = %s
            """,
            (doctor_id, hospital_id),
        ).fetchone()
        if not doctor:
            raise HTTPException(status_code=404, detail="Doctor not found")

        new_current = int(doctor["current_token"]) + 1
        new_ahead = max(0, int(doctor["queue_ahead"]) - 1)

        conn.execute(
            """
            UPDATE doctors
            SET current_token = %s, queue_ahead = %s
            WHERE id = %s AND hospital_id = %s
            """,
            (new_current, new_ahead, doctor_id, hospital_id),
        )

        served_token = conn.execute(
            """
            UPDATE tokens
            SET status = 'SERVED'
            WHERE id = (
                SELECT id FROM tokens
                WHERE hospital_id = %s AND doctor_id = %s AND status = 'WAITING'
                ORDER BY booked_at ASC
                LIMIT 1
            )
            RETURNING id, code, status
            """,
            (hospital_id, doctor_id),
        ).fetchone()

    return {
        "hospital_id": hospital_id,
        "doctor_id": doctor_id,
        "current_token": new_current,
        "queue_ahead": new_ahead,
        "served_token": dict(served_token) if served_token else None,
    }


@app.get("/queue/state")
def queue_state(hospital_id: str | None = None) -> dict[str, Any]:
    query = """
        SELECT id, hospital_id, name, specialty, room, fee, avg_mins, current_token, queue_ahead
        FROM doctors
    """
    params: list[Any] = []
    if hospital_id:
        query += " WHERE hospital_id = %s"
        params.append(hospital_id)
    query += " ORDER BY id"

    with get_db_connection() as conn:
        doctors = conn.execute(query, params).fetchall()
    return {
        "doctors": [dict(d) for d in doctors],
        "locations": HOSPITAL_LOCATIONS,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/analytics/summary")
def analytics_summary() -> dict[str, Any]:
    with get_db_connection() as conn:
        counts = conn.execute(
            """
            SELECT
                COUNT(*) AS total_booked,
                COUNT(*) FILTER (WHERE status = 'SERVED') AS served,
                COUNT(*) FILTER (WHERE status = 'WAITING') AS waiting,
                COUNT(*) FILTER (WHERE status = 'CANCELLED') AS cancelled
            FROM tokens
            """
        ).fetchone()
        hourly = conn.execute(
            """
            SELECT
                TO_CHAR(booked_at AT TIME ZONE 'UTC', 'HH24:00') AS hour,
                COUNT(*) AS count
            FROM tokens
            GROUP BY 1
            ORDER BY 1
            """
        ).fetchall()

    return {
        "total_booked": int(counts["total_booked"] or 0),
        "served": int(counts["served"] or 0),
        "waiting": int(counts["waiting"] or 0),
        "cancelled": int(counts["cancelled"] or 0),
        "hourly_load": [dict(r) for r in hourly],
    }


@app.post("/tokens/walk-in")
def book_walk_in_token(
    payload: WalkInTokenRequest,
    _admin: dict[str, Any] = Depends(require_role("ADMIN")),
) -> dict[str, Any]:
    result = book_token(
        BookTokenRequest(
            hospital_id=payload.hospital_id,
            doctor_id=payload.doctor_id,
            patient_name=payload.patient_name,
        )
    )
    return {**result, "source": "walk-in", "phone": payload.phone}

@app.put("/hospitals/{hospital_id}/payment-config")
def update_hospital_payment_config(
    hospital_id: str,
    payload: HospitalPaymentConfigRequest,
    _admin: dict[str, Any] = Depends(require_role("ADMIN")),
) -> dict[str, Any]:
    modes = [m.strip().upper() for m in (payload.payment_modes or []) if m.strip()]
    if not modes:
        modes = ["CASH_COUNTER"]
    with get_db_connection() as conn:
        row = conn.execute(
            """
            UPDATE hospitals
            SET upi_id = %s,
                qr_image_url = %s,
                payment_modes = %s,
                consultation_fee_inr = %s
            WHERE id = %s
            RETURNING id, upi_id, qr_image_url, payment_modes, consultation_fee_inr
            """,
            (payload.upi_id, payload.qr_image_url, modes, max(0, payload.consultation_fee_inr), hospital_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Hospital not found")
        return dict(row)

@app.post("/tokens/{token_id}/verify-payment")
def verify_token_payment(
    token_id: str,
    _admin: dict[str, Any] = Depends(require_role("ADMIN")),
) -> dict[str, Any]:
    with get_db_connection() as conn:
        row = conn.execute(
            """
            UPDATE tokens
            SET payment_status = 'VERIFIED',
                payment_verified_at = NOW()
            WHERE id = %s
            RETURNING id, code, payment_mode, payment_ref, payment_status, payment_verified_at
            """,
            (token_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Token not found")
        return dict(row)

app.include_router(prescriptions_router)
