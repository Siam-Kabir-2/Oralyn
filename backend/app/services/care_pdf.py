"""Render private, clinician-authored documents from immutable database snapshots."""

from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from threading import Lock
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import LongTable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


FONT = "OralynBengali"
FONT_PATH = Path(__file__).resolve().parents[1] / "assets/fonts/NotoSansBengali.ttf"
RENDER_LOCK = Lock()
PRESCRIPTION_PDF_VERSION = "v2"


def _date(value: str) -> str:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).strftime("%d %b %Y, %H:%M %Z")


def _paragraph(value, style):
    safe = escape(str(value)).replace("\r\n", "\n").replace("\r", "\n").replace("\n", "<br/>")
    return Paragraph(safe, style)


def _prescription_date(value: str) -> str:
    issued = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if issued.tzinfo is None:
        issued = issued.replace(tzinfo=timezone.utc)
    issued = issued.astimezone(timezone.utc)
    month = ("Jan", "Feb", "Mar", "Apr", "May", "Jun",
             "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")[issued.month - 1]
    return f"{issued.day:02} {month} {issued.year}, {issued.hour:02}:{issued.minute:02} UTC"


def _direction_parts(value, style, width):
    # Keep the medication identity beside every part of a very long direction.
    paragraph = _paragraph(value, style)
    max_height = 298
    while paragraph.wrap(width, max_height)[1] > max_height:
        part, paragraph = paragraph.split(width, max_height)
        yield part
    yield paragraph


def _render_prescription(output: BytesIO, record: dict) -> None:
    ink = HexColor("#142936")
    muted = HexColor("#4c616a")
    accent = HexColor("#135956")
    border = HexColor("#ccd9d9")
    paper = HexColor("#f5f8f8")
    margin = 47
    left = margin + 6
    right = A4[0] - left
    width = right - left

    body = ParagraphStyle("RxBody", fontName=FONT, fontSize=10.5, leading=15.5,
                          textColor=ink, shaping=1)
    label = ParagraphStyle("RxLabel", fontName="Helvetica-Bold", fontSize=8,
                           leading=11, textColor=accent)
    title = ParagraphStyle("RxTitle", fontName="Helvetica-Bold", fontSize=31,
                           leading=36, textColor=ink)
    section = ParagraphStyle("RxSection", parent=label, fontSize=12,
                             leading=16, spaceBefore=13, spaceAfter=5, keepWithNext=True)
    meta = ParagraphStyle("RxMeta", parent=body, fontSize=9.5, leading=14, textColor=muted)
    table_header = ParagraphStyle("RxTableHeader", parent=label, fontSize=9, textColor=white)
    row_number = ParagraphStyle("RxNumber", parent=meta, alignment=1)

    def table_cell(label_text, value, *extra):
        return [_paragraph(label_text, label), Spacer(1, 4), _paragraph(value, body), *extra]

    masthead = Table([[
        [_paragraph("ORALYN", label), Spacer(1, 5), _paragraph("Prescription", title)],
        table_cell("DATE ISSUED", _prescription_date(record["issued_at"])),
    ]], colWidths=[width - 143, 143], style=TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 13),
        ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
        ("LINEBELOW", (0, 0), (-1, -1), 1.2, accent),
    ]))
    identity = Table([[
        table_cell("PATIENT", record.get("patient_name") or "Name unavailable"),
        table_cell("PRESCRIBER", record["doctor_name"],
                   _paragraph(f"Registration no. {record['registration_reference']}", meta)),
    ]], colWidths=[width / 2, width / 2], style=TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), paper),
        ("BOX", (0, 0), (-1, -1), 0.6, border),
        ("LINEBEFORE", (1, 0), (1, 0), 0.6, border),
        ("LEFTPADDING", (0, 0), (-1, -1), 13),
        ("RIGHTPADDING", (0, 0), (-1, -1), 13),
        ("TOPPADDING", (0, 0), (-1, -1), 11),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 11),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    story = [
        masthead, Spacer(1, 16), identity,
        _paragraph("Clinical diagnosis", section), _paragraph(record["diagnosis"], body),
    ]
    if record["medications"]:
        directions_width = width - 199
        rows = [
            [_paragraph("Rx  |  Medications", section), "", ""],
            [_paragraph(name, table_header) for name in ("#", "Medication and strength", "Directions")],
        ]
        for number, item in enumerate(record["medications"], start=1):
            name = " ".join(item["name"].split())
            for index, directions in enumerate(_direction_parts(item["directions"], body, directions_width - 12)):
                display_name = name if index == 0 else f"{name} (continued)"
                rows.append([_paragraph(number, row_number), _paragraph(display_name, body), directions])
        story.append(LongTable(rows, colWidths=[29, 170, directions_width], repeatRows=2,
                               style=TableStyle([
                                   ("SPAN", (0, 0), (-1, 0)),
                                   ("BACKGROUND", (0, 1), (-1, 1), accent),
                                   ("ROWBACKGROUNDS", (0, 2), (-1, -1), (white, paper)),
                                   ("BOX", (0, 1), (-1, -1), 0.6, border),
                                   ("VALIGN", (0, 0), (-1, -1), "TOP"),
                                   ("TOPPADDING", (0, 0), (-1, -1), 8),
                                   ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                                   ("TOPPADDING", (0, 0), (-1, 0), 13),
                                   ("BOTTOMPADDING", (0, 0), (-1, 0), 5),
                                   ("LEFTPADDING", (0, 0), (0, 0), 0),
                               ])))
    else:
        story.extend((_paragraph("Rx  |  Medications", section), _paragraph("No medications prescribed.", body)))
    for key, name in (("advice", "Care advice"), ("follow_up", "Follow-up")):
        if record.get(key):
            story.extend((_paragraph(name, section), _paragraph(record[key], body)))

    def page_details(canvas, document):
        canvas.saveState()
        canvas.setStrokeColor(border)
        canvas.line(left, 49, right, 49)
        canvas.setFillColor(muted)
        canvas.setFont("Helvetica", 8)
        canvas.drawString(left, 35, f"Prescription reference {record['id']}")
        canvas.drawString(left, 23, "Oralyn  |  Private care document")
        canvas.drawRightString(right, 35, f"Page {document.page}")
        if document.page > 1:
            canvas.setFont("Helvetica-Bold", 9)
            canvas.drawString(left, A4[1] - 37, "Oralyn  |  Prescription")
        canvas.restoreState()

    SimpleDocTemplate(
        output, pagesize=A4, title="Prescription", author="Oralyn", invariant=1,
        leftMargin=margin, rightMargin=margin, topMargin=55, bottomMargin=66,
    ).build(story, onFirstPage=page_details, onLaterPages=page_details)


def render_care_pdf(kind: str, record: dict) -> bytes:
    output = BytesIO()
    title = "Laboratory report"
    ink = HexColor("#0f172a")
    muted = HexColor("#475569")
    blue = HexColor("#075985")

    with RENDER_LOCK:
        if FONT not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont(FONT, str(FONT_PATH), shapable=True))
        if kind == "prescription":
            _render_prescription(output, record)
            return output.getvalue()
        text = ParagraphStyle("CareBody", fontName=FONT, fontSize=11, leading=17, textColor=ink, shaping=1)
        heading = ParagraphStyle("CareHeading", parent=text, fontSize=12, leading=18,
                                 textColor=blue, spaceBefore=11, keepWithNext=True)
        title_style = ParagraphStyle("CareTitle", parent=text, fontSize=26, leading=35)
        note = ParagraphStyle("CareMeta", parent=text, fontSize=9, leading=14, textColor=muted)
        story = [Paragraph("Oralyn", heading), Paragraph(title, title_style), Spacer(1, 9)]

        def add(value, style=text):
            story.append(_paragraph(value, style))

        def section(label, value):
            if value:
                add(label, heading)
                add(value)

        add(f"Document reference: {record['id']}", note)
        if record.get("patient_name"):
            add(f"Patient: {record['patient_name']}", note)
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
