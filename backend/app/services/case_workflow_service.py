"""Case workflow management: Doctor Lab Referral, Lab Order tracking, and Prescription PDF issuance."""

import os
import json
import base64
from pathlib import Path
from datetime import datetime
from uuid import uuid4

from app.services.prescription_service import generate_prescription_pdf

# Root data locations
ROOT_DIR = Path(__file__).resolve().parents[3]
LAB_ORDERS_FILE = ROOT_DIR / "lab" / "backend" / "data" / "lab_orders.json"
PRESCRIPTIONS_DIR = ROOT_DIR / "backend" / "data"
PRESCRIPTIONS_FILE = PRESCRIPTIONS_DIR / "prescriptions.json"
FEES_FILE = ROOT_DIR / "admin" / "backend" / "data" / "doctor_fees.json"


def _ensure_paths():
    PRESCRIPTIONS_DIR.mkdir(parents=True, exist_ok=True)
    if not PRESCRIPTIONS_FILE.exists():
        PRESCRIPTIONS_FILE.write_text("[]", encoding="utf-8")
    if not LAB_ORDERS_FILE.parent.exists():
        LAB_ORDERS_FILE.parent.mkdir(parents=True, exist_ok=True)
    if not LAB_ORDERS_FILE.exists():
        LAB_ORDERS_FILE.write_text("[]", encoding="utf-8")


def read_lab_orders() -> list[dict]:
    _ensure_paths()
    try:
        return json.loads(LAB_ORDERS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return []


def write_lab_orders(orders: list[dict]) -> None:
    _ensure_paths()
    try:
        LAB_ORDERS_FILE.write_text(json.dumps(orders, indent=2), encoding="utf-8")
    except Exception as e:
        print(f"[CaseWorkflow] Error saving lab orders: {e}")


def read_prescriptions() -> list[dict]:
    _ensure_paths()
    try:
        return json.loads(PRESCRIPTIONS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return []


def write_prescriptions(prescriptions: list[dict]) -> None:
    _ensure_paths()
    try:
        PRESCRIPTIONS_FILE.write_text(json.dumps(prescriptions, indent=2), encoding="utf-8")
    except Exception as e:
        print(f"[CaseWorkflow] Error saving prescriptions: {e}")


def get_doctor_fee(doctor_id_or_name: str, default: int = 500) -> int:
    try:
        if FEES_FILE.exists():
            data = json.loads(FEES_FILE.read_text(encoding="utf-8"))
            return data.get(doctor_id_or_name, data.get("default_fee", default))
    except Exception:
        pass
    return default


class CaseWorkflowService:

    @staticmethod
    def create_lab_referral(
        screening_id: str,
        case_assignment_id: str,
        doctor_id: str,
        doctor_name: str,
        patient_id: str,
        patient_name: str,
        tests: list[dict],
        clinical_notes: str,
        waive_commission: bool = False
    ) -> dict:
        """Creates a lab order from the doctor referral.
        Splits fee 25% Doctor / 75% Platform (0% Doctor if waived).
        """
        # Calculate total fee from requested tests
        total_fee = sum(float(t.get("fee") or t.get("standard_fee") or 0.0) for t in tests)
        if total_fee == 0:
            total_fee = 1200.00  # Default test fee if unspecified

        doctor_commission = 0.0 if waive_commission else round(total_fee * 0.25, 2)
        platform_fee = round(total_fee * 0.75, 2)

        order_id = f"lab_{int(datetime.now().timestamp() * 1000)}"
        new_order = {
            "id": order_id,
            "screening_id": screening_id,
            "case_assignment_id": case_assignment_id,
            "doctor_id": doctor_id,
            "doctor_name": doctor_name,
            "patient_id": patient_id,
            "patient_name": patient_name,
            "tests_requested": tests,
            "clinical_notes": clinical_notes,
            "total_lab_fee": total_fee,
            "doctor_commission_waived": bool(waive_commission),
            "doctor_share": doctor_commission,
            "platform_share": platform_fee,
            "payment_status": "pending_payment",
            "order_status": "awaiting_payment",
            "payment_tran_id": None,
            "report_findings": None,
            "report_summary": None,
            "technician_name": None,
            "created_at": datetime.utcnow().isoformat() + "Z",
            "paid_at": None,
            "completed_at": None
        }

        orders = read_lab_orders()
        orders.insert(0, new_order)
        write_lab_orders(orders)
        return new_order

    @staticmethod
    def get_lab_order_for_screening(screening_id: str) -> dict | None:
        orders = read_lab_orders()
        for o in orders:
            if o.get("screening_id") == str(screening_id):
                return o
        return None

    @staticmethod
    def get_lab_order_for_case(case_assignment_id: str) -> dict | None:
        orders = read_lab_orders()
        for o in orders:
            if o.get("case_assignment_id") == str(case_assignment_id):
                return o
        return None

    @staticmethod
    def issue_prescription(
        case_assignment_id: str,
        screening_id: str,
        doctor_id: str,
        doctor_name: str,
        doctor_title: str,
        doctor_reg_no: str,
        patient_id: str,
        patient_name: str,
        diagnosis: str,
        medications: list[dict],
        clinical_advice: str,
        next_follow_up: str,
        lab_findings: str | None = None
    ) -> dict:
        """Issues clinical prescription, generates PDF, and marks case as resolved."""
        pdf_bytes = generate_prescription_pdf(
            doctor_name=doctor_name,
            doctor_title=doctor_title,
            doctor_reg_no=doctor_reg_no,
            patient_name=patient_name,
            patient_id=patient_id,
            screening_id=screening_id,
            diagnosis=diagnosis,
            medications=medications,
            clinical_advice=clinical_advice,
            follow_up=next_follow_up,
            lab_findings=lab_findings
        )

        pdf_b64 = base64.b64encode(pdf_bytes).decode("ascii")
        prescription_id = f"rx_{uuid4().hex[:12]}"
        created_at = datetime.utcnow().isoformat() + "Z"

        record = {
            "id": prescription_id,
            "case_assignment_id": case_assignment_id,
            "screening_id": screening_id,
            "doctor_id": doctor_id,
            "doctor_name": doctor_name,
            "patient_id": patient_id,
            "patient_name": patient_name,
            "diagnosis": diagnosis,
            "medications": medications,
            "clinical_advice": clinical_advice,
            "next_follow_up": next_follow_up,
            "pdf_filename": f"prescription_{screening_id[:8]}.pdf",
            "pdf_data_base64": pdf_b64,
            "created_at": created_at,
            "status": "resolved"
        }

        prescriptions = read_prescriptions()
        prescriptions.insert(0, record)
        write_prescriptions(prescriptions)
        return record

    @staticmethod
    def get_prescription(screening_id: str) -> dict | None:
        prescriptions = read_prescriptions()
        for p in prescriptions:
            if p.get("screening_id") == str(screening_id):
                return p
        return None
