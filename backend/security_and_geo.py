from datetime import datetime, timedelta, timezone
import base64
import hashlib
import hmac
import json
import os
from typing import Any
from fastapi import Header, HTTPException

HOSPITAL_LOCATIONS: dict[str, dict[str, Any]] = {
    "h1": {
        "name": "Roorkee City Multispeciality Hospital",
        "address": "Civil Lines, near IIT Roorkee Gate, Roorkee, Uttarakhand",
        "latitude": 29.8543,
        "longitude": 77.8880,
    }
}


def get_jwt_secret() -> str:
    return os.getenv("JWT_SECRET", "mediqueue-dev-secret-change-in-prod").strip()


def get_admin_passcode() -> str:
    return os.getenv("ADMIN_PASSCODE", "OPD2027").strip()


def create_token(subject: str, role: str, hours: int = 12) -> str:
    normalized_role = role.strip().upper()
    if normalized_role not in ("ADMIN", "PATIENT"):
        raise ValueError("Invalid role")

    payload = {
        "sub": subject,
        "role": normalized_role,
        "exp": int((datetime.now(timezone.utc) + timedelta(hours=hours)).timestamp()),
    }
    raw = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    ).decode("ascii")
    sig = hmac.new(
        get_jwt_secret().encode("utf-8"),
        raw.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"{raw}.{sig}"


def verify_token(token: str) -> dict[str, Any]:
    try:
        raw, sig = token.strip().split(".", 1)
        expected = hmac.new(
            get_jwt_secret().encode("utf-8"),
            raw.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise ValueError("Invalid signature")

        padded = raw + "=" * (-len(raw) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if not isinstance(payload, dict):
            raise ValueError("Invalid payload")

        if int(payload.get("exp", 0)) < int(datetime.now(timezone.utc).timestamp()):
            raise ValueError("Token expired")

        if payload.get("role") not in ("ADMIN", "PATIENT"):
            raise ValueError("Invalid role")

        return payload
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired token") from exc


def require_role(required_role: str):
    expected_role = required_role.strip().upper()

    def _dependency(authorization: str | None = Header(default=None)) -> dict[str, Any]:
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="Missing bearer token")

        token = authorization.split(" ", 1)[1].strip()
        payload = verify_token(token)
        if payload.get("role") != expected_role:
            raise HTTPException(status_code=403, detail=f"{expected_role} access required")
        return payload

    return _dependency


def get_hospital_geo(hospital_id: str) -> dict[str, Any] | None:
    return HOSPITAL_LOCATIONS.get(hospital_id)
