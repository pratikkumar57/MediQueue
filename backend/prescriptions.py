import re
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from db import get_db_connection, is_db_configured

router = APIRouter(prefix="/prescriptions", tags=["prescriptions"])

# Fallback store when DATABASE_URL is not configured locally
_MEMORY_VAULT: List[dict] = []


class PrescriptionItem(BaseModel):
    medicine_name: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None
    instructions: Optional[str] = None


class PrescriptionScanRequest(BaseModel):
    raw_text: str = Field(..., min_length=1)
    patient_name: Optional[str] = "Patient"
    doctor_name: Optional[str] = None
    hospital_id: Optional[str] = None


class PrescriptionSaveRequest(BaseModel):
    patient_name: str
    doctor_name: Optional[str] = None
    hospital_id: Optional[str] = None
    raw_text: Optional[str] = None
    notes: Optional[str] = None
    reviewed: bool = True
    items: List[PrescriptionItem] = Field(default_factory=list)


def _parse_line_to_item(line: str) -> Optional[PrescriptionItem]:
    clean = re.sub(r"^[\-\*\d\.\)\s]+", "", line).strip()
    if len(clean) < 3:
        return None
    dosage_match = re.search(r"(\d+\s?(?:mg|ml|mcg|g|tab|cap))", clean, re.IGNORECASE)
    freq_match = re.search(r"\b(OD|BD|TDS|QID|SOS|HS|1-0-1|1-1-1|0-0-1|1-0-0|twice daily|once daily)\b", clean, re.IGNORECASE)
    dur_match = re.search(r"(\d+\s?(?:day|days|week|weeks|month|months|d))", clean, re.IGNORECASE)

    med_name = clean
    for m in (dosage_match, freq_match, dur_match):
        if m:
            med_name = med_name.replace(m.group(0), "")
    med_name = re.sub(r"\s{2,}", " ", med_name).strip(" -,:;")
    if not med_name:
        med_name = clean

    return PrescriptionItem(
        medicine_name=med_name,
        dosage=dosage_match.group(1) if dosage_match else "",
        frequency=freq_match.group(1).upper() if freq_match else "",
        duration=dur_match.group(1) if dur_match else "",
        instructions="After food" if "pc" in clean.lower() or "after" in clean.lower() else "",
    )


@router.post("/scan")
def scan_prescription(payload: PrescriptionScanRequest):
    lines = [ln for ln in payload.raw_text.splitlines() if ln.strip()]
    items = []
    for ln in lines:
        item = _parse_line_to_item(ln)
        if item:
            items.append(item.model_dump())

    return {
        "patient_name": payload.patient_name or "Patient",
        "doctor_name": payload.doctor_name or "",
        "hospital_id": payload.hospital_id or "",
        "raw_text": payload.raw_text,
        "confidence": 0.88 if items else 0.4,
        "reviewed": False,
        "items": items,
    }


@router.post("")
def save_prescription(payload: PrescriptionSaveRequest):
    rx_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    record = {
        "id": rx_id,
        "patient_name": payload.patient_name,
        "doctor_name": payload.doctor_name or "",
        "hospital_id": payload.hospital_id or "",
        "raw_text": payload.raw_text or "",
        "notes": payload.notes or "",
        "reviewed": payload.reviewed,
        "created_at": created_at,
        "items": [it.model_dump() for it in payload.items],
    }

    if is_db_configured():
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO prescriptions (id, patient_name, doctor_name, hospital_id, raw_text, notes, reviewed)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    (rx_id, payload.patient_name, payload.doctor_name, payload.hospital_id, payload.raw_text, payload.notes, payload.reviewed),
                )
                for it in payload.items:
                    cur.execute(
                        """
                        INSERT INTO prescription_items (id, prescription_id, medicine_name, dosage, frequency, duration, instructions)
                        VALUES (%s, %s, %s, %s, %s, %s, %s)
                        """,
                        (str(uuid.uuid4()), rx_id, it.medicine_name, it.dosage, it.frequency, it.duration, it.instructions),
                    )
            conn.commit()
    else:
        _MEMORY_VAULT.insert(0, record)

    return record


@router.get("")
def list_prescriptions():
    if not is_db_configured():
        return _MEMORY_VAULT

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, patient_name, doctor_name, hospital_id, raw_text, notes, reviewed, created_at FROM prescriptions ORDER BY created_at DESC LIMIT 50"
            )
            rows = cur.fetchall()
            result = []
            for r in rows:
                rx_id = str(r[0])
                cur.execute(
                    "SELECT medicine_name, dosage, frequency, duration, instructions FROM prescription_items WHERE prescription_id = %s",
                    (rx_id,),
                )
                items = [
                    {
                        "medicine_name": it[0],
                        "dosage": it[1] or "",
                        "frequency": it[2] or "",
                        "duration": it[3] or "",
                        "instructions": it[4] or "",
                    }
                    for it in cur.fetchall()
                ]
                result.append({
                    "id": rx_id,
                    "patient_name": r[1],
                    "doctor_name": r[2] or "",
                    "hospital_id": r[3] or "",
                    "raw_text": r[4] or "",
                    "notes": r[5] or "",
                    "reviewed": bool(r[6]),
                    "created_at": r[7].isoformat() if r[7] else "",
                    "items": items,
                })
            return result
