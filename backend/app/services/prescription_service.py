"""Clinical Prescription PDF Generator and Management Service."""

import io
import os
import base64
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable


def generate_prescription_pdf(
    doctor_name: str,
    doctor_title: str,
    doctor_reg_no: str,
    patient_name: str,
    patient_id: str,
    screening_id: str,
    diagnosis: str,
    medications: list[dict],
    clinical_advice: str,
    follow_up: str,
    lab_findings: str | None = None
) -> bytes:
    """Generates a professional, clinical-grade prescription PDF."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    story = []

    # Custom styles
    primary_color = colors.HexColor("#0284c7")
    dark_color = colors.HexColor("#0f172a")
    gray_color = colors.HexColor("#64748b")
    light_bg = colors.HexColor("#f8fafc")

    doc_header_style = ParagraphStyle(
        'DocHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=16,
        textColor=dark_color,
        leading=20
    )
    doc_sub_style = ParagraphStyle(
        'DocSub',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=gray_color,
        leading=12
    )
    clinic_brand_style = ParagraphStyle(
        'ClinicBrand',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=15,
        textColor=primary_color,
        alignment=2,  # Right align
        leading=18
    )
    clinic_sub_style = ParagraphStyle(
        'ClinicSub',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        textColor=gray_color,
        alignment=2,
        leading=11
    )

    # 1. Top Header: Doctor on left, Oralyn on right
    doctor_info = [
        Paragraph(doctor_name, doc_header_style),
        Paragraph(doctor_title or "BDS, Oral & Maxillofacial Specialist", doc_sub_style),
        Paragraph(f"BMDC Reg. No: {doctor_reg_no or 'Verified Clinician'}", doc_sub_style),
    ]
    clinic_info = [
        Paragraph("ORALYN TELE-HEALTH", clinic_brand_style),
        Paragraph("Oral Pathology & Consultation Network", clinic_sub_style),
        Paragraph(f"Date: {datetime.now().strftime('%d %B, %Y')}", clinic_sub_style),
    ]

    header_table = Table([[doctor_info, clinic_info]], colWidths=[320, 212])
    header_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
    ]))
    story.append(header_table)
    story.append(HRFlowable(width="100%", thickness=1.5, color=primary_color, spaceAfter=12))

    # 2. Patient Information Bar
    patient_data = [
        [
            Paragraph(f"<b>Patient:</b> {patient_name or 'Anonymous'}", styles['Normal']),
            Paragraph(f"<b>Patient ID:</b> {patient_id[:12] if patient_id else 'N/A'}", styles['Normal']),
            Paragraph(f"<b>Case Ref:</b> {screening_id[:8]}", styles['Normal']),
        ]
    ]
    patient_table = Table(patient_data, colWidths=[200, 170, 162])
    patient_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), light_bg),
        ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
    ]))
    story.append(patient_table)
    story.append(Spacer(1, 14))

    # 3. Clinical Diagnosis & Lab Investigation
    diag_heading = ParagraphStyle('DiagH', fontName='Helvetica-Bold', fontSize=10, textColor=dark_color)
    diag_text = ParagraphStyle('DiagT', fontName='Helvetica', fontSize=9, textColor=dark_color, leading=13)
    
    story.append(Paragraph("<b>CLINICAL DIAGNOSIS:</b>", diag_heading))
    story.append(Paragraph(diagnosis or "Clinical oral mucosal evaluation conducted.", diag_text))
    story.append(Spacer(1, 8))

    if lab_findings:
        story.append(Paragraph("<b>PATHOLOGY LAB FINDINGS & SUMMARY:</b>", diag_heading))
        story.append(Paragraph(lab_findings, diag_text))
        story.append(Spacer(1, 8))

    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#cbd5e1"), spaceAfter=12, spaceBefore=4))

    # 4. Rx Symbol & Medications Table
    rx_style = ParagraphStyle('Rx', fontName='Helvetica-Bold', fontSize=18, textColor=primary_color, spaceAfter=8)
    story.append(Paragraph("&#8478; (Prescription)", rx_style))

    if medications and len(medications) > 0:
        table_rows = [
            [
                Paragraph("<b>#</b>", styles['Normal']),
                Paragraph("<b>Medicine / Generic</b>", styles['Normal']),
                Paragraph("<b>Dosage</b>", styles['Normal']),
                Paragraph("<b>Frequency & Duration</b>", styles['Normal']),
                Paragraph("<b>Instructions</b>", styles['Normal']),
            ]
        ]
        for idx, med in enumerate(medications, start=1):
            name = med.get('name') or med.get('medicine_name') or 'Prescribed Medicine'
            dosage = med.get('dosage') or '-'
            freq = med.get('frequency') or med.get('duration') or 'As directed'
            instructions = med.get('instructions') or 'After meals'
            table_rows.append([
                Paragraph(str(idx), styles['Normal']),
                Paragraph(f"<b>{name}</b>", styles['Normal']),
                Paragraph(dosage, styles['Normal']),
                Paragraph(freq, styles['Normal']),
                Paragraph(instructions, styles['Normal']),
            ])

        med_table = Table(table_rows, colWidths=[24, 170, 90, 130, 118])
        med_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#f1f5f9")),
            ('TEXTCOLOR', (0, 0), (-1, 0), dark_color),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        story.append(med_table)
    else:
        story.append(Paragraph("No pharmacological agents required at this time.", styles['Normal']))

    story.append(Spacer(1, 14))

    # 5. Clinical Advice & Instructions
    if clinical_advice:
        story.append(Paragraph("<b>ADVICE & INSTRUCTIONS:</b>", diag_heading))
        story.append(Paragraph(clinical_advice, diag_text))
        story.append(Spacer(1, 10))

    # 6. Follow-up
    if follow_up:
        story.append(Paragraph("<b>FOLLOW-UP SCHEDULE:</b>", diag_heading))
        story.append(Paragraph(follow_up, diag_text))
        story.append(Spacer(1, 16))

    # 7. Doctor's Signature Area
    story.append(Spacer(1, 20))
    sig_data = [
        ["", Paragraph(f"<b>{doctor_name}</b><br/>{doctor_title or 'Specialist'}<br/><i>Oralyn Clinical Network</i>", styles['Normal'])]
    ]
    sig_table = Table(sig_data, colWidths=[340, 192])
    sig_table.setStyle(TableStyle([
        ('ALIGN', (1, 0), (1, 0), 'CENTER'),
        ('LINEABOVE', (1, 0), (1, 0), 1, dark_color),
        ('TOPPADDING', (1, 0), (1, 0), 6),
    ]))
    story.append(sig_table)

    # 8. Footer Notice
    footer_text = Paragraph(
        "<font size=7 color='#94a3b8'>This digital prescription is electronically verified through the Oralyn Tele-Screening Platform. "
        "Generated pursuant to national telehealth guidelines. Valid for dispensing at registered pharmacies.</font>",
        ParagraphStyle('Footer', alignment=1, spaceBefore=20)
    )
    story.append(footer_text)

    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
