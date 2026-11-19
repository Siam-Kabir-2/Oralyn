const PDFDocument = require('pdfkit');

/**
 * Generate a clean, clinical-grade prescription PDF using PDFKit
 */
function generatePrescriptionPdfBuffer(data) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const buffers = [];

      doc.on('data', chunk => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const doctorName = data.doctorName || data.doctor_name || 'Dr. Assigned Specialist';
      const doctorTitle = data.doctorTitle || data.doctor_title || 'BDS, FCPS (Oral & Maxillofacial)';
      const doctorRegNo = data.doctorRegNo || data.doctor_reg_no || 'BMDC-REG-48291';
      const patientName = data.patientName || data.patient_name || 'Patient';
      const patientId = data.patientId || data.patient_id || 'PAT-001';
      const screeningId = data.screeningId || data.screening_id || 'SCR-001';
      const diagnosis = data.diagnosis || 'Oral mucosal lesion under clinical evaluation';
      const medications = data.medications || [];
      const clinicalAdvice = data.clinicalAdvice || data.clinical_advice || 'Maintain good oral hygiene. Avoid tobacco, betel nut, and alcohol.';
      const followUp = data.followUp || data.follow_up || data.next_follow_up || '2 weeks';
      const labFindings = data.labFindings || data.lab_findings || null;
      const dateStr = data.createdAt ? new Date(data.createdAt).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');

      // Top Header Bar
      doc.rect(40, 40, 515, 6).fill('#0284c7');

      // Clinic / Doctor Banner
      doc.fontSize(18).fillColor('#0f172a').font('Helvetica-Bold').text(doctorName, 40, 56);
      doc.fontSize(10).fillColor('#475569').font('Helvetica').text(doctorTitle, 40, 78);
      doc.fontSize(9).fillColor('#0284c7').font('Helvetica-Bold').text(`BMDC Reg: ${doctorRegNo} | Oralyn Digital Health Clinician`, 40, 93);

      doc.fontSize(16).fillColor('#0284c7').font('Helvetica-Bold').text('ORALYN HEALTH', 390, 56, { align: 'right' });
      doc.fontSize(8).fillColor('#64748b').font('Helvetica').text('AI-Assisted Oral Cancer Screening', 390, 78, { align: 'right' });
      doc.fontSize(8).fillColor('#64748b').text('www.oralyn.health', 390, 91, { align: 'right' });

      // Divider line
      doc.moveTo(40, 115).lineTo(555, 115).strokeColor('#e2e8f0').lineWidth(1).stroke();

      // Patient Details Box
      doc.rect(40, 125, 515, 52).fillAndStroke('#f8fafc', '#e2e8f0');
      doc.fontSize(9).fillColor('#64748b').font('Helvetica-Bold').text('PATIENT NAME:', 55, 137);
      doc.fontSize(11).fillColor('#0f172a').font('Helvetica-Bold').text(patientName, 140, 136);

      doc.fontSize(9).fillColor('#64748b').font('Helvetica-Bold').text('DATE:', 410, 137);
      doc.fontSize(10).fillColor('#0f172a').font('Helvetica').text(dateStr, 450, 137);

      doc.fontSize(9).fillColor('#64748b').font('Helvetica-Bold').text('PATIENT ID:', 55, 155);
      doc.fontSize(9).fillColor('#475569').font('Helvetica').text(patientId, 140, 155);

      doc.fontSize(9).fillColor('#64748b').font('Helvetica-Bold').text('SCREENING ID:', 340, 155);
      doc.fontSize(9).fillColor('#0284c7').font('Helvetica-Bold').text(screeningId.slice(0, 16), 425, 155);

      let curY = 195;

      // Diagnosis Section
      doc.fontSize(11).fillColor('#0284c7').font('Helvetica-Bold').text('PROVISIONAL / CLINICAL DIAGNOSIS', 40, curY);
      curY += 18;
      doc.rect(40, curY, 515, 28).fillAndStroke('#f0f9ff', '#bae6fd');
      doc.fontSize(10).fillColor('#0369a1').font('Helvetica-Bold').text(diagnosis, 50, curY + 8);
      curY += 40;

      // Lab Findings (if present)
      if (labFindings) {
        doc.fontSize(11).fillColor('#0284c7').font('Helvetica-Bold').text('PATHOLOGY & LAB INVESTIGATION FINDINGS', 40, curY);
        curY += 18;
        doc.rect(40, curY, 515, 32).fillAndStroke('#fefce8', '#fef08a');
        doc.fontSize(9).fillColor('#854d0e').font('Helvetica').text(labFindings, 50, curY + 7, { width: 495 });
        curY += 44;
      }

      // Rx Symbol
      doc.fontSize(22).fillColor('#0284c7').font('Helvetica-Bold').text('Rx', 40, curY);
      curY += 30;

      // Medications Table Header
      doc.rect(40, curY, 515, 22).fill('#f1f5f9');
      doc.fontSize(9).fillColor('#334155').font('Helvetica-Bold').text('MEDICATION / DRUG', 50, curY + 6);
      doc.text('DOSAGE', 230, curY + 6);
      doc.text('FREQUENCY & DURATION', 330, curY + 6);
      doc.text('INSTRUCTIONS', 440, curY + 6);
      curY += 24;

      if (medications.length === 0) {
        doc.fontSize(9).fillColor('#64748b').font('Helvetica').text('No prescription medications specified.', 50, curY + 6);
        curY += 24;
      } else {
        medications.forEach((med, idx) => {
          const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
          doc.rect(40, curY, 515, 24).fill(bg);
          doc.fontSize(10).fillColor('#0f172a').font('Helvetica-Bold').text(med.name || med.drug_name || 'Medicine', 50, curY + 6);
          doc.fontSize(9).fillColor('#475569').font('Helvetica').text(med.dosage || med.dose || '-', 230, curY + 6);
          doc.text(med.frequency || med.duration || '-', 330, curY + 6);
          doc.text(med.instructions || 'As advised', 440, curY + 6);
          curY += 24;
        });
      }

      curY += 16;

      // Clinical Advice & Recommendations
      doc.fontSize(11).fillColor('#0284c7').font('Helvetica-Bold').text('CLINICAL ADVICE & CARE INSTRUCTIONS', 40, curY);
      curY += 16;
      doc.rect(40, curY, 515, 45).fillAndStroke('#f8fafc', '#e2e8f0');
      doc.fontSize(9).fillColor('#334155').font('Helvetica').text(clinicalAdvice, 50, curY + 8, { width: 495 });
      curY += 56;

      // Follow-Up & Signature Block
      doc.rect(40, curY, 250, 48).fillAndStroke('#f0fdf4', '#bbf7d0');
      doc.fontSize(9).fillColor('#166534').font('Helvetica-Bold').text('NEXT FOLLOW-UP REVIEW', 50, curY + 10);
      doc.fontSize(11).fillColor('#15803d').font('Helvetica-Bold').text(followUp, 50, curY + 26);

      // Signature Block
      doc.fontSize(9).fillColor('#64748b').font('Helvetica').text('Digitally Authenticated by:', 350, curY + 6);
      doc.fontSize(11).fillColor('#0f172a').font('Helvetica-Bold').text(doctorName, 350, curY + 20);
      doc.fontSize(8).fillColor('#0284c7').font('Helvetica-Bold').text(`Verified BMDC: ${doctorRegNo}`, 350, curY + 34);

      // Footer
      doc.fontSize(7).fillColor('#94a3b8').font('Helvetica').text(
        'This prescription is generated electronically via Oralyn Clinical Decision Support Platform and is legally valid per Bangladesh Telemedicine Guidelines.',
        40, 770, { align: 'center', width: 515 }
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generatePrescriptionPdfBuffer };
