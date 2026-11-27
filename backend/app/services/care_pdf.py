"""Render private, clinician-authored documents from immutable database snapshots."""

from datetime import datetime
from io import BytesIO
from pathlib import Path
from threading import Lock
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer


FONT = "OralynBengali"
FONT_PATH = Path(__file__).resolve().parents[1] / "assets/fonts/NotoSansBengali.ttf"
RENDER_LOCK = Lock()


def _date(value: str) -> str:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).strftime("%d %b %Y, %H:%M %Z")


def render_care_pdf(kind: str, record: dict) -> bytes:
    output = BytesIO()
    title = "Prescription" if kind == "prescription" else "Laboratory report"
    ink = HexColor("#0f172a")
    muted = HexColor("#475569")
    blue = HexColor("#075985")

    with RENDER_LOCK:
        if FONT not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont(FONT, str(FONT_PATH), shapable=True))
        text = ParagraphStyle("CareBody", fontName=FONT, fontSize=11, leading=17, textColor=ink, shaping=1)
        heading = ParagraphStyle("CareHeading", parent=text, fontSize=12, leading=18,
                                 textColor=blue, spaceBefore=11, keepWithNext=True)
        title_style = ParagraphStyle("CareTitle", parent=text, fontSize=26, leading=35)
        note = ParagraphStyle("CareMeta", parent=text, fontSize=9, leading=14, textColor=muted)
        story = [Paragraph("Oralyn", heading), Paragraph(title, title_style), Spacer(1, 9)]

        def paragraph(value, style=text):
            safe = escape(str(value)).replace("\r\n", "\n").replace("\r", "\n").replace("\n", "<br/>")
            return Paragraph(safe, style)

        def add(value, style=text):
            story.append(paragraph(value, style))

        def section(label, value):
            if value:
                add(label, heading)
                add(value)

        add(f"Document reference: {record['id']}", note)
        if record.get("patient_name"):
            add(f"Patient: {record['patient_name']}", note)
        if kind == "prescription":
            add(f"Issued: {_date(record['issued_at'])}", note)
            add(f"Doctor: {record['doctor_name']}", note)
            add(f"Registration: {record['registration_reference']}", note)
            section("Clinical diagnosis", record["diagnosis"])
            if record["medications"]:
                add("Medications", heading)
                for item in record["medications"]:
                    story.append(KeepTogether([
                        paragraph(item["name"]), paragraph(item["directions"]), Spacer(1, 6),
                    ]))
            section("Care advice", record.get("advice"))
            section("Follow-up", record.get("follow_up"))
        else:
            add(f"Reported: {_date(record['reported_at'])}", note)
            add(f"Facility: {record['facility_name']}", note)
            add(f"Reported by: {record['reporter_name']}", note)
            section("Tests requested", "\n".join(item["name"] for item in record["tests"]))
            section("Findings", record["report_findings"])
            section("Summary", record["report_summary"])

        def footer(canvas, document):
            canvas.saveState()
            canvas.setStrokeColor(HexColor("#cbd5e1"))
            canvas.line(document.leftMargin, 43, A4[0] - document.rightMargin, 43)
            canvas.setFillColor(muted)
            canvas.setFont("Helvetica", 8)
            canvas.drawString(document.leftMargin, 29, "Oralyn | Private care document")
            canvas.drawRightString(A4[0] - document.rightMargin, 29, f"Page {document.page}")
            canvas.restoreState()

        SimpleDocTemplate(
            output, pagesize=A4, title=title, author="Oralyn", invariant=1,
            leftMargin=48, rightMargin=48, topMargin=40, bottomMargin=62,
        ).build(story, onFirstPage=footer, onLaterPages=footer)
    return output.getvalue()
