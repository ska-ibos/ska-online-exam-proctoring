const bcrypt = require('bcryptjs');
const { get, run, all } = require('../config/database');

let hasSeeded = false;

const seedData = async (force = false) => {
  if (hasSeeded && !force) return;
  hasSeeded = true;

  try {
    // 1. Check & Ensure Admin Account
    const adminExists = await get(`SELECT id FROM users WHERE email = ?`, ['admin@exam.com']);
    if (!adminExists) {
      const adminHash = await bcrypt.hash('admin123', 10);
      await run(
        `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
        ['System Admin', 'admin@exam.com', adminHash, 'admin']
      );
      console.log('Seeded Admin account: admin@exam.com / admin123');
    }

    // 2. Check & Ensure Default Student Account
    const studentExists = await get(`SELECT id FROM users WHERE email = ?`, ['student@exam.com']);
    if (!studentExists) {
      const studentHash = await bcrypt.hash('student123', 10);
      await run(
        `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
        ['Alex Johnson', 'student@exam.com', studentHash, 'student']
      );
      console.log('Seeded Student account: student@exam.com / student123');
    }

    // Ensure Accountant - Written Questionnaire Exam Paper exists
    let acctExam = await get(`SELECT id FROM exams WHERE title = ?`, ['Accountant – Written Questionnaire & Assessment']);
    let acctExamId;

    if (!acctExam) {
      const acctResult = await run(
        `INSERT INTO exams (
          public_token, access_code, title, description, duration_minutes, total_marks, passing_marks, 
          is_active, is_published, max_attempts, max_violations, enable_fullscreen, enable_camera, enable_mic, show_results, subject, difficulty
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 10, 2, 1, 0, 0, 1, 'Financial Accounting', 'Intermediate')`,
        [
          'EXAM-ACCOUNTANT-2026',
          'ACCT2026',
          'Accountant – Written Questionnaire & Assessment',
          'Official Written Questionnaire & Practical Accounting Assessment for Accountant candidates (Bilingual English & Hindi) covering accounting software, bank statements, sales/purchase entries, BRS, and transaction journal entries.',
          20,
          12,
          8
        ]
      );
      acctExamId = acctResult.lastID;
    } else {
      acctExamId = acctExam.id;
      await run(`UPDATE exams SET is_active = 1, is_published = 1, public_token = 'EXAM-ACCOUNTANT-2026', access_code = 'ACCT2026', subject = 'Financial Accounting', difficulty = 'Intermediate' WHERE id = ?`, [acctExamId]);
    }

    // Seed Second Real Exam: General Aptitude & Professional Skills Assessment
    let aptExam = await get(`SELECT id FROM exams WHERE title = ?`, ['General Aptitude & Professional Skills Assessment']);
    let aptExamId;
    if (!aptExam) {
      const aptResult = await run(
        `INSERT INTO exams (
          public_token, access_code, title, description, duration_minutes, total_marks, passing_marks,
          is_active, is_published, max_attempts, max_violations, enable_fullscreen, enable_camera, enable_mic, show_results, subject, difficulty
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 10, 2, 1, 0, 0, 1, 'General Aptitude', 'Intermediate')`,
        [
          'EXAM-APTITUDE-2026',
          'APT2026',
          'General Aptitude & Professional Skills Assessment',
          'Official evaluation test covering quantitative reasoning, logical problem-solving, office computer proficiency, and basic business awareness.',
          15,
          5,
          3
        ]
      );
      aptExamId = aptResult.lastID;

      const aptQuestions = [
        {
          question_text: '1. What is the next number in the logical series: 3, 7, 15, 31, 63, ...?\n(लॉजिकल सीरीज़ 3, 7, 15, 31, 63, ... में अगला नंबर कौन सा है?)',
          option_a: '127 (Rule: multiply by 2 and add 1)',
          option_b: '125',
          option_c: '128',
          option_d: '120',
          correct_option: 'A'
        },
        {
          question_text: '2. If 5 workers complete a project in 10 days, how many days will 10 workers take working at the same speed?\n(यदि 5 कर्मचारी 10 दिनों में एक काम पूरा करते हैं, तो वही काम 10 कर्मचारी कितने दिनों में करेंगे?)',
          option_a: '5 Days (5 दिन)',
          option_b: '10 Days (10 दिन)',
          option_c: '20 Days (20 दिन)',
          option_d: '2.5 Days (2.5 दिन)',
          correct_option: 'A'
        },
        {
          question_text: '3. Which of the following is an official primary financial statement?\n(निम्नलिखित में से कौन सा एक आधिकारिक प्राथमिक वित्तीय विवरण (Financial Statement) है?)',
          option_a: 'Balance Sheet (तुलन पत्र / बैलेंस शीट)',
          option_b: 'Marketing Proposal (मार्केटिंग प्रस्ताव)',
          option_c: 'Employee Resume (कर्मचारी बायोडाटा)',
          option_d: 'Organization Chart (संगठन चार्ट)',
          correct_option: 'A'
        },
        {
          question_text: '4. What is the full form of GST in taxation?\n(कराधान (Taxation) में GST का पूर्ण रूप (Full Form) क्या है?)',
          option_a: 'Goods and Services Tax (गुड्स एंड सर्विसेज टैक्स)',
          option_b: 'General Sales Tax (जनरल सेल्स टैक्स)',
          option_c: 'Government System Tax (गवर्नमेंट सिस्टम टैक्स)',
          option_d: 'Global Service Tariff (ग्लोबल सर्विस टैरिफ)',
          correct_option: 'A'
        },
        {
          question_text: '5. What is the standard keyboard shortcut for UNDO in computer software?\n(कंप्यूटर सॉफ्टवेयर में UNDO करने के लिए मानक कीबोर्ड शॉर्टकट क्या है?)',
          option_a: 'Ctrl + Z',
          option_b: 'Ctrl + Y',
          option_c: 'Ctrl + C',
          option_d: 'Ctrl + V',
          correct_option: 'A'
        }
      ];

      for (const q of aptQuestions) {
        await run(
          `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [aptExamId, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option]
        );
      }
    } else {
      aptExamId = aptExam.id;
      await run(`UPDATE exams SET is_active = 1, is_published = 1 WHERE id = ?`, [aptExamId]);
    }

    // Deactivate any trial demo exams
    await run(`UPDATE exams SET is_active = 0, is_published = 0 WHERE title LIKE '%Trial Demo%'`);

    const qCount = await get(`SELECT COUNT(*) as count FROM questions WHERE exam_id = ?`, [acctExamId]);
    if (!qCount || qCount.count === 0) {

      const acctQuestions = [
        {
          question_text: '1. Are you comfortable with the office location and commute?\n(क्या ऑफिस का लोकेशन आपके लिए ठीक है?)',
          option_a: 'Yes, fully comfortable with office location & commute mode (हाँ, ठीक है)',
          option_b: 'No, location is inconvenient (नहीं, सुविधाजनक नहीं है)',
          option_c: 'Requires remote work option (रिमोट वर्क आवश्यक है)',
          option_d: 'Comfortable only with transportation provided (परिवहन सुविधा के साथ सही है)',
          correct_option: 'A'
        },
        {
          question_text: '2. Have you used any accounting software (e.g. Tally Prime, Zoho Books, Busy, QuickBooks)?\n(क्या आपने कभी अकाउंटिंग सॉफ्टवेयर का उपयोग किया है?)',
          option_a: 'Yes, proficient in Tally Prime & accounting software (हाँ, उपयोग किया है)',
          option_b: 'Yes, basic knowledge of Excel only (केवल बेसिक ज्ञान है)',
          option_c: 'No prior software experience (अनुभव नहीं है)',
          option_d: 'Learned theoretically only (केवल थ्योरी पढ़ी है)',
          correct_option: 'A'
        },
        {
          question_text: '3. Do you know how to upload / import a bank statement into accounting software?\n(क्या आप बैंक स्टेटमेंट अपलोड/इम्पोर्ट करना जानते हैं?)',
          option_a: 'Yes, via CSV/Excel import and automated bank feed matching (हाँ, प्रक्रिया पता है)',
          option_b: 'No, only manual entry (नहीं, केवल मैन्युअल एंट्री)',
          option_c: 'Only print statement reading (केवल प्रिंट पढ़ना आता है)',
          option_d: 'Never performed bank upload (कभी नहीं किया)',
          correct_option: 'A'
        },
        {
          question_text: '4. Do you know how to pass Purchase and Sales entries in accounting books?\n(क्या आप खरीद और बिक्री की एंट्री करना जानते हैं?)',
          option_a: 'Yes, with proper GST, HSN, and vendor/customer ledgers (हाँ, पूरी प्रक्रिया के साथ)',
          option_b: 'Only basic Cash sales (केवल नकद बिक्री)',
          option_c: 'No knowledge of sales entries (जानकारी नहीं है)',
          option_d: 'Require supervisor guidance (मार्गदर्शन की आवश्यकता है)',
          correct_option: 'A'
        },
        {
          question_text: '5. Do you know how to perform Bank Reconciliation Statement (BRS)?\n(क्या आप बैंक मिलान / Bank Reconciliation करना जानते हैं?)',
          option_a: 'Yes, reconciling passbook balance with cashbook entries (हाँ, बैंक मिलान करना आता है)',
          option_b: 'No, unfamiliar with BRS (BRS की जानकारी नहीं है)',
          option_c: 'Only theoretical understanding (केवल थ्योरी पता है)',
          option_d: 'Partial matching only (आंशिक मिलान)',
          correct_option: 'A'
        },
        {
          question_text: '6. Do you know how to pass Journal Entries & Ledger Scrutiny?\n(क्या आप जर्नल एंट्री और लेजर स्क्रूटनी करना जानते हैं?)',
          option_a: 'Yes, using Golden Rules of Accounting & balance verification (हाँ, जर्नल और लेजर स्क्रूटनी पता है)',
          option_b: 'No, cannot perform scrutiny (नहीं आता)',
          option_c: 'Only ledger viewing (केवल लेजर देखना आता है)',
          option_d: 'Basic journal entries without scrutiny (केवल बेसिक एंट्री)',
          correct_option: 'A'
        },
        {
          question_text: '7. Transaction 1: Bank charge of Rs 250 for the month of May \'26. What is the correct Journal Entry?\n(मई \'26 के लिए 250 रुपये का बैंक शुल्क (Bank Charge). सही एंट्री क्या होगी?)',
          option_a: 'Bank Charges A/c Dr 250  TO  Bank A/c 250',
          option_b: 'Bank A/c Dr 250  TO  Bank Charges A/c 250',
          option_c: 'Cash A/c Dr 250  TO  Bank Charges A/c 250',
          option_d: 'Expense A/c Dr 250  TO  Cash A/c 250',
          correct_option: 'A'
        },
        {
          question_text: '8. Transaction 2: Salary paid to employee X Rs. 10,000. What is the correct Journal Entry?\n(कर्मचारी X को 10,000 रुपये का वेतन (Salary) दिया गया. सही एंट्री क्या होगी?)',
          option_a: 'Salary A/c Dr 10,000  TO  Cash/Bank A/c 10,000',
          option_b: 'Employee X A/c Dr 10,000  TO  Salary A/c 10,000',
          option_c: 'Cash A/c Dr 10,000  TO  Salary A/c 10,000',
          option_d: 'Bank A/c Dr 10,000  TO  Employee X A/c 10,000',
          correct_option: 'A'
        },
        {
          question_text: '9. Transaction 3: Sales of Rs 50,000 to client Y. What is the correct Journal Entry?\n(क्लाइंट Y को 50,000 रुपये की बिक्री (Sales) की गई. सही एंट्री क्या होगी?)',
          option_a: 'Client Y A/c Dr 50,000  TO  Sales A/c 50,000',
          option_b: 'Sales A/c Dr 50,000  TO  Client Y A/c 50,000',
          option_c: 'Cash A/c Dr 50,000  TO  Sales A/c 50,000',
          option_d: 'Bank A/c Dr 50,000  TO  Client Y A/c 50,000',
          correct_option: 'A'
        },
        {
          question_text: '10. Transaction 4: Rent received of Rs 25,000 for the month of June \'26. What is the correct Journal Entry?\n(जून \'26 महीने के लिए 25,000 रुपये का किराया (Rent) प्राप्त हुआ. सही एंट्री क्या होगी?)',
          option_a: 'Cash/Bank A/c Dr 25,000  TO  Rent Income A/c 25,000',
          option_b: 'Rent Income A/c Dr 25,000  TO  Cash A/c 25,000',
          option_c: 'Tenant A/c Dr 25,000  TO  Rent Expense A/c 25,000',
          option_d: 'Bank A/c Dr 25,000  TO  Capital A/c 25,000',
          correct_option: 'A'
        },
        {
          question_text: '11. Transaction 5: Loan received from Mr. Z of Rs 1,00,000. What is the correct Journal Entry?\n(मिस्टर Z से 1,00,000 रुपये का ऋण (Loan) प्राप्त हुआ. सही एंट्री क्या होगी?)',
          option_a: 'Bank/Cash A/c Dr 1,00,000  TO  Loan from Mr. Z A/c 1,00,000',
          option_b: 'Loan from Mr. Z A/c Dr 1,00,000  TO  Bank A/c 1,00,000',
          option_c: 'Mr. Z A/c Dr 1,00,000  TO  Capital A/c 1,00,000',
          option_d: 'Cash A/c Dr 1,00,000  TO  Sales A/c 1,00,000',
          correct_option: 'A'
        },
        {
          question_text: '12. What is the Golden Rule of Accounting for Real Accounts?\n(रियल अकाउंट (Real Account) का स्वर्णिम नियम क्या है?)',
          option_a: 'Debit what comes in, Credit what goes out (जो आए उसे डेबिट, जो जाए उसे क्रेडिट)',
          option_b: 'Debit the receiver, Credit the giver (पाने वाले को डेबिट, देने वाले को क्रेडिट)',
          option_c: 'Debit all expenses, Credit all incomes (सभी व्यय को डेबिट, सभी आय को क्रेडिट)',
          option_d: 'Debit assets, Credit liabilities only (केवल संपत्तियों को डेबिट)',
          correct_option: 'A'
        }
      ];

      for (const q of acctQuestions) {
        await run(
          `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [acctExamId, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option]
        );
      }
    }

    // 3. Seed CA Specialized Test 1: GST & Indirect Taxation Practical Screening
    let gstExam = await get(`SELECT id FROM exams WHERE title = ?`, ['GST & Indirect Taxation Practical Screening']);
    if (!gstExam) {
      const gstResult = await run(
        `INSERT INTO exams (
          public_token, access_code, title, description, duration_minutes, total_marks, passing_marks, 
          is_active, is_published, max_attempts, max_violations, enable_fullscreen, enable_camera, enable_mic, show_results, subject, difficulty
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 10, 2, 1, 0, 0, 1, 'GST Compliance', 'Advanced')`,
        [
          'EXAM-GST-2026',
          'GST2026',
          'GST & Indirect Taxation Practical Screening',
          'CA Firm specialized candidate assessment evaluating GST compliance knowledge, GSTR-3B/1 deadlines, Input Tax Credit (ITC) Section 16 eligibility, RCM rules, and E-Way bill thresholds.',
          15,
          5,
          3
        ]
      );
      const gstExamId = gstResult.lastID;
      const gstQuestions = [
        {
          question_text: '1. Under Section 16 of CGST Act, what is the maximum time limit for claiming Input Tax Credit (ITC) for a financial year?',
          option_a: '30th November following the end of financial year or filing of annual return, whichever is earlier',
          option_b: '31st March of the financial year',
          option_c: 'No time limit for ITC claim',
          option_d: '6 months from invoice date',
          correct_option: 'A'
        },
        {
          question_text: '2. What is the mandatory monetary threshold for generating an E-Way Bill for inter-state movement of goods?',
          option_a: 'Rs. 50,000',
          option_b: 'Rs. 1,00,000',
          option_c: 'Rs. 25,000',
          option_d: 'Rs. 2,00,000',
          correct_option: 'A'
        },
        {
          question_text: '3. Under Reverse Charge Mechanism (RCM), who is responsible for paying GST to the Government treasury?',
          option_a: 'The Recipient of Goods or Services',
          option_b: 'The Supplier of Goods or Services',
          option_c: 'Both Supplier and Recipient 50% each',
          option_d: 'Transporter',
          correct_option: 'A'
        },
        {
          question_text: '4. What is the standard monthly due date for filing GSTR-1 (Outward Supplies Return) for monthly taxpayers?',
          option_a: '11th of the following month',
          option_b: '20th of the following month',
          option_c: '31st of the following month',
          option_d: '15th of the following month',
          correct_option: 'A'
        },
        {
          question_text: '5. How many digits comprise a standard GSTIN (GST Identification Number) in India?',
          option_a: '15 Digits',
          option_b: '10 Digits',
          option_c: '12 Digits',
          option_d: '16 Digits',
          correct_option: 'A'
        }
      ];
      for (const q of gstQuestions) {
        await run(`INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`, [gstExamId, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option]);
      }
    }

    // 4. Seed CA Specialized Test 2: Income Tax & TDS Practical Assessment
    let tdsExam = await get(`SELECT id FROM exams WHERE title = ?`, ['Income Tax & TDS Practical Assessment']);
    if (!tdsExam) {
      const tdsResult = await run(
        `INSERT INTO exams (
          public_token, access_code, title, description, duration_minutes, total_marks, passing_marks, 
          is_active, is_published, max_attempts, max_violations, enable_fullscreen, enable_camera, enable_mic, show_results, subject, difficulty
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 10, 2, 1, 0, 0, 1, 'Income Tax & TDS', 'Advanced')`,
        [
          'EXAM-TDS-2026',
          'TDS2026',
          'Income Tax & TDS Practical Assessment',
          'CA Firm candidate evaluation test covering Section 194J/194C TDS rates, quarterly Form 26Q deadlines, Advance Tax schedule, and Section 44AD presumptive taxation.',
          15,
          5,
          3
        ]
      );
      const tdsExamId = tdsResult.lastID;
      const tdsQuestions = [
        {
          question_text: '1. What is the standard rate of TDS deduction under Section 194J for Professional Fees paid to a CA or Advocate?',
          option_a: '10%',
          option_b: '2%',
          option_c: '5%',
          option_d: '20%',
          correct_option: 'A'
        },
        {
          question_text: '2. Under Section 194C, what is the rate of TDS for payments made to an Individual Contractor?',
          option_a: '1%',
          option_b: '2%',
          option_c: '5%',
          option_d: '10%',
          correct_option: 'A'
        },
        {
          question_text: '3. Which Quarterly TDS Return Form is used for reporting TDS deducted on payments other than Salaries (e.g. Rent, Interest, Professional Fees)?',
          option_a: 'Form 26Q',
          option_b: 'Form 24Q',
          option_c: 'Form 27Q',
          option_d: 'Form 16A',
          correct_option: 'A'
        },
        {
          question_text: '4. What is the first Advance Tax installment due date for corporate and non-corporate assessees (15% of advance tax payable)?',
          option_a: '15th June',
          option_b: '15th September',
          option_c: '15th December',
          option_d: '15th March',
          correct_option: 'A'
        },
        {
          question_text: '5. What is the maximum turnover threshold for eligible businesses to claim Presumptive Taxation scheme under Section 44AD?',
          option_a: 'Rs. 2 Crores (up to 3 Crores if cash receipts <= 5%)',
          option_b: 'Rs. 50 Lakhs',
          option_c: 'Rs. 5 Crores',
          option_d: 'Rs. 1 Crore',
          correct_option: 'A'
        }
      ];
      for (const q of tdsQuestions) {
        await run(`INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`, [tdsExamId, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option]);
      }
    }

    // 5. Seed Practical Test Exam for All Students (Max Violations / Strikes = 2)
    let pracExam = await get(`SELECT id FROM exams WHERE title = ?`, ['Practical Test Exam']);
    if (!pracExam) {
      const pracResult = await run(
        `INSERT INTO exams (
          public_token, access_code, title, description, duration_minutes, total_marks, passing_marks, 
          is_active, is_published, max_attempts, max_violations, enable_fullscreen, enable_camera, enable_mic, show_results, visibility_type, subject, difficulty
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 10, 2, 1, 0, 0, 1, 'all', 'Practical Knowledge', 'Intermediate')`,
        [
          'EXAM-PRACTICAL-2026',
          'PRAC2026',
          'Practical Test Exam',
          'Practical assessment test paper for all students with max 2 strikes limit.',
          15,
          5,
          3
        ]
      );
      const pracExamId = pracResult.lastID;
      const pracQuestions = [
        {
          question_text: '1. What is the standard keyboard shortcut to copy selected text in Windows?\n(विंडोज में चुने गए टेक्स्ट को कॉपी करने का मानक कीबोर्ड शॉर्टकट क्या है?)',
          option_a: 'Ctrl + C',
          option_b: 'Ctrl + V',
          option_c: 'Ctrl + X',
          option_d: 'Ctrl + P',
          correct_option: 'A'
        },
        {
          question_text: '2. Which software application is used for spreadsheet calculation and tabular data?\n(स्प्रेडशीट गणना और डेटा विश्लेषण के लिए किस सॉफ्टवेयर का उपयोग किया जाता है?)',
          option_a: 'Microsoft Excel / Google Sheets',
          option_b: 'Microsoft Paint',
          option_c: 'Notepad',
          option_d: 'Adobe Reader',
          correct_option: 'A'
        },
        {
          question_text: '3. What is the maximum number of allowed strikes/violations before auto-submitting in this Practical Test Exam?\n(इस प्रैक्टिकल टेस्ट एग्जाम में ऑटो-सबमिट होने से पहले अधिकतम कितनी स्ट्राइक/चेतावनी की अनुमति है?)',
          option_a: '2 Strikes (2 चेतावनियाँ)',
          option_b: '5 Strikes',
          option_c: '10 Strikes',
          option_d: 'Unlimited',
          correct_option: 'A'
        },
        {
          question_text: '4. What does WWW stand for in web internet addresses?\n(वेब इंटरनेट एड्रेस में WWW का क्या अर्थ है?)',
          option_a: 'World Wide Web',
          option_b: 'World Wide Work',
          option_c: 'Wide Web Window',
          option_d: 'World Web Wire',
          correct_option: 'A'
        },
        {
          question_text: '5. Which file format is universally used for sharing official non-editable digital documents?\n(डिजिटल दस्तावेज साझा करने के लिए किस फ़ाइल स्वरूप (Format) का व्यापक रूप से उपयोग किया जाता है?)',
          option_a: 'PDF (Portable Document Format)',
          option_b: 'TXT (Text File)',
          option_c: 'EXE (Executable)',
          option_d: 'ZIP (Archive)',
          correct_option: 'A'
        }
      ];

      for (const q of pracQuestions) {
        await run(`INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`, [pracExamId, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option]);
      }
      console.log('Seeded Practical Test Exam (2 strikes) for all students.');
    } else {
      await run(`UPDATE exams SET is_active = 1, is_published = 1, max_violations = 2, visibility_type = 'all' WHERE id = ?`, [pracExam.id]);
    }
  } catch (error) {
    console.error('Error seeding initial database data:', error);
  }
};

module.exports = seedData;
