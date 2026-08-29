/**
 * Export Utilities for Online Exam System
 * Provides zero-dependency native Excel (.xls/.xlsx compatible) and direct PDF file download capabilities.
 */
import html2pdf from 'html2pdf.js';

/**
 * Exports tabular data to Microsoft Excel (.xls/.xlsx compatible spreadsheet)
 */
export const exportToExcel = (headers, rows, filename, sheetTitle = 'Report') => {
  if (!rows || rows.length === 0) {
    alert('No data available to export.');
    return;
  }

  const tableHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="content-type" content="text/plain; charset=UTF-8"/>
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>${sheetTitle}</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <style>
          body { font-family: Arial, sans-serif; }
          .title { font-size: 16px; font-weight: bold; color: #047857; margin-bottom: 10px; }
          .subtitle { font-size: 11px; color: #64748b; margin-bottom: 15px; }
          table { border-collapse: collapse; width: 100%; }
          th { background-color: #059669; color: #ffffff; font-weight: bold; font-size: 12px; padding: 10px; border: 1px solid #047857; text-align: left; }
          td { font-size: 11px; padding: 8px; border: 1px solid #cbd5e1; color: #1e293b; }
          tr:nth-child(even) { background-color: #f8fafc; }
        </style>
      </head>
      <body>
        <div class="title">${sheetTitle}</div>
        <div class="subtitle">Generated on ${new Date().toLocaleString()} | Official C.A. Firm Recruitment Portal</div>
        <table>
          <thead>
            <tr>
              ${headers.map((h) => `<th>${h}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (row) => `
              <tr>
                ${row.map((cell) => `<td>${cell !== null && cell !== undefined ? String(cell).replace(/</g, '&lt;').replace(/>/g, '&gt;') : ''}</td>`).join('')}
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const cleanFilename = filename.toLowerCase().endsWith('.xls') ? filename : `${filename}.xls`;
  link.setAttribute('download', cleanFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Direct PDF Download (Exports formal tabular report directly to PDF without print popups)
 */
export const exportToPDF = (title, headers, rows, filename = 'Report.pdf') => {
  if (!rows || rows.length === 0) {
    alert('No data available to export to PDF.');
    return;
  }

  const container = document.createElement('div');
  container.style.padding = '20px';
  container.style.fontFamily = "'Segoe UI', Arial, sans-serif";
  container.style.color = '#0f172a';
  container.style.background = '#ffffff';

  container.innerHTML = `
    <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 18px;">
      <div>
        <div style="font-size: 18px; font-weight: 800; color: #047857; text-transform: uppercase;">SHUBHAM & ASSOCIATES - CHARTERED ACCOUNTANTS</div>
        <div style="font-size: 11px; color: #475569; margin-top: 4px;">Recruitment & Assessment Management Portal</div>
      </div>
      <div style="text-align: right; font-size: 11px; color: #64748b;">
        <div><strong>Report:</strong> ${title}</div>
        <div><strong>Date:</strong> ${new Date().toLocaleDateString()}</div>
      </div>
    </div>
    <div style="background: #ecfdf5; color: #047857; font-weight: 700; padding: 6px 12px; border-radius: 4px; border: 1px solid #a7f3d0; font-size: 11px; display: inline-block; margin-bottom: 12px;">📋 ${title} (${rows.length} Total Records)</div>
    <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px;">
      <thead>
        <tr>
          ${headers.map((h) => `<th style="background: #059669; color: #ffffff; font-weight: 700; text-align: left; padding: 8px 10px; border: 1px solid #047857;">${h}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row, idx) => `
          <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            ${row.map((cell) => `<td style="padding: 8px 10px; border: 1px solid #e2e8f0; color: #334155;">${cell !== null && cell !== undefined ? cell : ''}</td>`).join('')}
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
    <div style="margin-top: 30px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px;">
      <div>Verified Confidential HR Assessment Records | Paper Trail Audit</div>
      <div>Page 1 of 1</div>
    </div>
  `;

  document.body.appendChild(container);
  const cleanFilename = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;

  const opt = {
    margin: [10, 10, 10, 10],
    filename: cleanFilename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
  };

  html2pdf().set(opt).from(container).save().then(() => {
    document.body.removeChild(container);
  }).catch(() => {
    if (document.body.contains(container)) document.body.removeChild(container);
  });
};

/**
 * Direct PDF Download for Student's Full Examination Paper & Evaluation Sheet
 */
export const exportStudentAnswerSheetPDF = (attempt, questions) => {
  if (!attempt || !questions) {
    alert('Answer sheet details not available.');
    return;
  }

  const container = document.createElement('div');
  container.style.padding = '20px';
  container.style.fontFamily = "'Segoe UI', Arial, sans-serif";
  container.style.color = '#0f172a';
  container.style.background = '#ffffff';

  const isTerminated = attempt.status === 'terminated';
  const isPassed = attempt.score >= attempt.passing_marks && !isTerminated;

  container.innerHTML = `
    <div style="border-bottom: 2.5px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start;">
      <div>
        <div style="font-size: 18px; font-weight: 800; color: #4f46e5; letter-spacing: 0.5px; text-transform: uppercase;">SHUBHAM & ASSOCIATES - CHARTERED ACCOUNTANTS</div>
        <div style="font-size: 11px; color: #475569; margin-top: 4px; font-weight: 600;">Official Student Examination Evaluation Sheet</div>
      </div>
      <div style="text-align: right; font-size: 11px; color: #64748b;">
        <div><strong>Attempt ID:</strong> #${attempt.attempt_id}</div>
        <div><strong>Submitted:</strong> ${attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : 'In Progress'}</div>
      </div>
    </div>

    <div style="background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 16px; margin-bottom: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
      <div>
        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">Candidate Name</div>
        <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${attempt.student_name}</div>
      </div>
      <div>
        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">Email Address</div>
        <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${attempt.student_email || 'N/A'}</div>
      </div>
      <div>
        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">Examination Paper</div>
        <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${attempt.exam_title}</div>
      </div>
      <div>
        <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">Proctoring Violations</div>
        <div style="font-size: 13px; font-weight: 700; color: ${attempt.tab_violations_count > 0 ? '#dc2626' : '#059669'}; margin-top: 2px;">
          ${attempt.tab_violations_count || 0} / 3 Exit Violations
        </div>
      </div>

      <div style="background: ${isPassed ? '#ecfdf5' : '#fef2f2'}; border: 1.5px solid ${isPassed ? '#a7f3d0' : '#fca5a5'}; color: ${isPassed ? '#047857' : '#dc2626'}; border-radius: 8px; padding: 12px 18px; text-align: center; grid-column: span 2; display: flex; justify-content: space-between; align-items: center;">
        <div style="font-size: 14px; font-weight: 800;">Assessment Marks: 🔒 Confidential (Submitted to HR)</div>
        <div style="padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; background: ${isPassed ? '#10b981' : '#ef4444'}; color: white;">
          ${isTerminated ? 'TERMINATED' : isPassed ? 'PASSED' : 'FAILED'}
        </div>
      </div>
    </div>

    <div style="font-size: 13px; font-weight: 800; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 16px; margin-top: 20px;">Question-by-Question Evaluation & Selected Answers</div>

    ${questions.map((q, idx) => {
      const userChoice = q.selected_option;
      const rightChoice = q.correct_option;
      const isCorrect = q.is_correct === 1;

      return `
        <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span style="font-weight: 800; color: #4f46e5; font-size: 12px;">Question ${idx + 1}</span>
            <span style="font-weight: 700; font-size: 10px; padding: 2px 6px; border-radius: 4px; background: ${userChoice ? (isCorrect ? '#dcfce7' : '#fee2e2') : '#f1f5f9'}; color: ${userChoice ? (isCorrect ? '#15803d' : '#b91c1c') : '#64748b'};">
              ${userChoice ? (isCorrect ? '✓ Correct' : '✗ Incorrect') : 'Unanswered'}
            </span>
          </div>
          <div style="font-size: 12px; font-weight: 600; color: #0f172a; margin-bottom: 10px;">${q.question_text}</div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
            ${['A', 'B', 'C', 'D'].map(key => {
              const text = q[`option_${key.toLowerCase()}`];
              const isSelected = userChoice === key;
              const isRight = rightChoice === key;

              let style = 'padding: 6px 10px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 10px; color: #334155;';
              if (isRight) style = 'padding: 6px 10px; border-radius: 6px; border: 1px solid #10b981; background: #ecfdf5; color: #047857; font-weight: 700;';
              else if (isSelected && !isCorrect) style = 'padding: 6px 10px; border-radius: 6px; border: 1px solid #ef4444; background: #fef2f2; color: #b91c1c; font-weight: 700;';

              return `
                <div style="${style}">
                  <strong>${key}:</strong> ${text || ''}
                  ${isSelected ? ' 👈 (Candidate Choice)' : ''}
                  ${isRight ? ' (Correct Answer)' : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('')}
  `;

  document.body.appendChild(container);
  const filename = `AnswerSheet_${(attempt.student_name || 'Candidate').replace(/\s+/g, '_')}_#${attempt.attempt_id}.pdf`;

  const opt = {
    margin: [10, 10, 10, 10],
    filename: filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  html2pdf().set(opt).from(container).save().then(() => {
    document.body.removeChild(container);
  }).catch(() => {
    if (document.body.contains(container)) document.body.removeChild(container);
  });
};
