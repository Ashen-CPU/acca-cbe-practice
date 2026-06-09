import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    // Check if user already exists
    const existingUser = await db.user.findFirst()
    if (existingUser) {
      console.log('[Seed API] User already exists:', existingUser.id)
      return NextResponse.json({ message: 'Data already seeded', userId: existingUser.id })
    }

    // Create user
    const user = await db.user.create({
      data: {
        email: 'student@examroom.com',
        name: 'Alex Johnson',
      },
    })

    // Create subjects
    const business = await db.subject.create({
      data: {
        userId: user.id,
        name: 'Business and Technology',
        description: 'Fundamentals of business organization, management, and technology',
        color: '#059669',
        icon: 'Briefcase',
        order: 0,
      },
    })

    const tax = await db.subject.create({
      data: {
        userId: user.id,
        name: 'Taxation',
        description: 'UK tax system, income tax, corporation tax, and VAT',
        color: '#dc2626',
        icon: 'Receipt',
        order: 1,
      },
    })

    const fr = await db.subject.create({
      data: {
        userId: user.id,
        name: 'Financial Reporting',
        description: 'IFRS standards, financial statements, and reporting requirements',
        color: '#2563eb',
        icon: 'BarChart3',
        order: 2,
      },
    })

    const audit = await db.subject.create({
      data: {
        userId: user.id,
        name: 'Audit and Assurance',
        description: 'Audit framework, internal controls, and audit procedures',
        color: '#7c3aed',
        icon: 'ShieldCheck',
        order: 3,
      },
    })

    // --- Business Chapters & Workspaces ---
    const bizCh1 = await db.chapter.create({
      data: { subjectId: business.id, name: 'Business Organization', order: 0 },
    })
    const bizCh2 = await db.chapter.create({
      data: { subjectId: business.id, name: 'Management & Leadership', order: 1 },
    })

    const bizWs1 = await db.workspace.create({
      data: { chapterId: bizCh1.id, name: 'Mock Exam 1', type: 'PRACTICE', description: 'Section A & B practice test — 45 min', timeLimit: 2700, order: 0 },
    })
    const bizWs2 = await db.workspace.create({
      data: { chapterId: bizCh1.id, name: 'Study Notes', type: 'NOTEBOOK', description: 'Your workspace for business org notes', order: 1 },
    })
    const bizWs3 = await db.workspace.create({
      data: { chapterId: bizCh2.id, name: 'Mock Exam 1', type: 'PRACTICE', description: 'Management & Leadership test — 30 min', timeLimit: 1800, order: 0 },
    })

    // Business Mock Exam 1 Questions
    const q1 = await db.question.create({
      data: {
        workspaceId: bizWs1.id, section: 'A', type: 'MCQ', order: 0, points: 2,
        text: 'Which of the following best describes a "tall" organisational structure?',
        explanation: 'A tall structure has many layers of management with a narrow span of control at each level, creating a clear hierarchy but potentially slower communication.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: q1.id, text: 'Few layers of management with a wide span of control', label: 'A', isCorrect: false, order: 0 },
        { questionId: q1.id, text: 'Many layers of management with a narrow span of control', label: 'B', isCorrect: true, order: 1 },
        { questionId: q1.id, text: 'No layers of management', label: 'C', isCorrect: false, order: 2 },
        { questionId: q1.id, text: 'A flat structure with delegated authority', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: q1.id } })

    const q2 = await db.question.create({
      data: {
        workspaceId: bizWs1.id, section: 'A', type: 'MCQ', order: 1, points: 2,
        text: 'In the context of Porter\'s Five Forces, which of the following would reduce the threat of new entrants?',
        explanation: 'High entry barriers such as large capital requirements, strong brand loyalty, or economies of scale make it difficult for new firms to enter the market.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: q2.id, text: 'Low brand loyalty among customers', label: 'A', isCorrect: false, order: 0 },
        { questionId: q2.id, text: 'Low economies of scale in the industry', label: 'B', isCorrect: false, order: 1 },
        { questionId: q2.id, text: 'High capital requirements to enter the market', label: 'C', isCorrect: true, order: 2 },
        { questionId: q2.id, text: 'Weak supplier power', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: q2.id } })

    const q3 = await db.question.create({
      data: {
        workspaceId: bizWs1.id, section: 'A', type: 'MCQ', order: 2, points: 2,
        text: 'Which of the following is a primary stakeholder in a company?',
        explanation: 'Primary stakeholders are those directly affected by the organisation\'s activities. Shareholders are primary stakeholders as they have a direct financial interest.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: q3.id, text: 'The local community', label: 'A', isCorrect: false, order: 0 },
        { questionId: q3.id, text: 'Shareholders', label: 'B', isCorrect: true, order: 1 },
        { questionId: q3.id, text: 'Environmental pressure groups', label: 'C', isCorrect: false, order: 2 },
        { questionId: q3.id, text: 'The media', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: q3.id } })

    const q4 = await db.question.create({
      data: {
        workspaceId: bizWs1.id, section: 'A', type: 'MCQ', order: 3, points: 2,
        text: 'What is the primary purpose of a SWOT analysis?',
        explanation: 'SWOT analysis helps organisations identify internal strengths and weaknesses, and external opportunities and threats, to inform strategic planning.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: q4.id, text: 'To set financial budgets for departments', label: 'A', isCorrect: false, order: 0 },
        { questionId: q4.id, text: 'To assess strengths, weaknesses, opportunities, and threats for strategic planning', label: 'B', isCorrect: true, order: 1 },
        { questionId: q4.id, text: 'To measure employee performance', label: 'C', isCorrect: false, order: 2 },
        { questionId: q4.id, text: 'To calculate return on investment', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: q4.id } })

    // Section B - Case Study questions
    const caseStudyText = `TechVenture Ltd is a medium-sized technology company founded 10 years ago by two entrepreneurs, Priya and Marcus. The company has grown rapidly, now employing 250 staff across three offices.

The organisational structure is currently "flat" — Priya and Marcus make most key decisions, with only two layers of middle management below them. Staff report that they enjoy the informal culture and quick decision-making, but some managers feel overwhelmed by their wide span of control (each manager supervises 25-30 staff).

Recently, the company won a major government contract worth £15m, which will require doubling the workforce within 18 months. Priya wants to maintain the current flat structure, arguing that it preserves the company's innovative culture. Marcus believes the company needs to adopt a taller, more formal structure with clearer reporting lines to manage the growth effectively.

The board has asked you to advise on the most appropriate organisational structure going forward.`

    const q5 = await db.question.create({
      data: {
        workspaceId: bizWs1.id, section: 'B', type: 'CASE', order: 4, points: 4,
        text: 'Identify TWO problems with the current organisational structure of TechVenture Ltd as described in the scenario.',
        caseContent: caseStudyText,
        explanation: 'The flat structure at TechVenture creates (1) managers with excessively wide spans of control (25-30 staff), leading to potential supervision issues, and (2) over-reliance on the two founders for decision-making, creating a bottleneck as the company grows.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: q5.id, text: 'Managers have too wide a span of control and are overwhelmed', label: 'A', isCorrect: true, order: 0 },
        { questionId: q5.id, text: 'The company lacks IT infrastructure', label: 'B', isCorrect: false, order: 1 },
        { questionId: q5.id, text: 'All key decisions depend on two founders, creating a bottleneck', label: 'C', isCorrect: true, order: 2 },
        { questionId: q5.id, text: 'Staff are unhappy with their salaries', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: q5.id } })

    const q6 = await db.question.create({
      data: {
        workspaceId: bizWs1.id, section: 'B', type: 'CASE', order: 5, points: 4,
        text: 'Which of the following best supports Marcus\'s argument for a taller organisational structure?',
        caseContent: caseStudyText,
        explanation: 'A taller structure would provide clearer reporting lines and more manageable spans of control, which is essential when doubling the workforce. This supports Marcus\'s concern about managing growth effectively.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: q6.id, text: 'A taller structure would preserve the innovative culture', label: 'A', isCorrect: false, order: 0 },
        { questionId: q6.id, text: 'A taller structure would provide clearer reporting lines and more manageable spans of control during rapid growth', label: 'B', isCorrect: true, order: 1 },
        { questionId: q6.id, text: 'A taller structure would reduce operational costs', label: 'C', isCorrect: false, order: 2 },
        { questionId: q6.id, text: 'A taller structure would eliminate the need for middle managers', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: q6.id } })

    // --- Tax Chapters & Workspaces ---
    const taxCh1 = await db.chapter.create({
      data: { subjectId: tax.id, name: 'Income Tax', order: 0 },
    })
    const taxCh2 = await db.chapter.create({
      data: { subjectId: tax.id, name: 'Corporation Tax', order: 1 },
    })

    const taxWs1 = await db.workspace.create({
      data: { chapterId: taxCh1.id, name: 'Income Tax Mock', type: 'PRACTICE', description: 'Income tax calculations — 40 min', timeLimit: 2400, order: 0 },
    })
    const taxWs2 = await db.workspace.create({
      data: { chapterId: taxCh1.id, name: 'Tax Worksheets', type: 'NOTEBOOK', description: 'Spreadsheet workspace for tax computations', order: 1 },
    })

    const tq1 = await db.question.create({
      data: {
        workspaceId: taxWs1.id, section: 'A', type: 'MCQ', order: 0, points: 2,
        text: 'For the tax year 2024/25, the basic rate limit for income tax in the UK is:',
        explanation: 'The basic rate limit for 2024/25 is £37,700. Income within this band is taxed at 20%, while income above this up to £125,140 is taxed at 40%.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: tq1.id, text: '£31,000', label: 'A', isCorrect: false, order: 0 },
        { questionId: tq1.id, text: '£37,700', label: 'B', isCorrect: true, order: 1 },
        { questionId: tq1.id, text: '£50,000', label: 'C', isCorrect: false, order: 2 },
        { questionId: tq1.id, text: '£125,140', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: tq1.id } })

    const tq2 = await db.question.create({
      data: {
        workspaceId: taxWs1.id, section: 'A', type: 'MCQ', order: 1, points: 2,
        text: 'Which of the following is NOT a allowable deduction for income tax purposes?',
        explanation: 'Personal living expenses are not allowable deductions. Only expenses incurred wholly and exclusively for the purpose of earning income can be deducted.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: tq2.id, text: 'Professional subscriptions', label: 'A', isCorrect: false, order: 0 },
        { questionId: tq2.id, text: 'Travel expenses for business purposes', label: 'B', isCorrect: false, order: 1 },
        { questionId: tq2.id, text: 'Personal living expenses', label: 'C', isCorrect: true, order: 2 },
        { questionId: tq2.id, text: 'Charitable donations under Gift Aid', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: tq2.id } })

    const tq3 = await db.question.create({
      data: {
        workspaceId: taxWs1.id, section: 'A', type: 'MCQ', order: 2, points: 2,
        text: 'The personal allowance for 2024/25 is:',
        explanation: 'The standard personal allowance for 2024/25 is £12,570. This is reduced by £1 for every £2 of adjusted net income above £100,000.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: tq3.id, text: '£10,000', label: 'A', isCorrect: false, order: 0 },
        { questionId: tq3.id, text: '£11,500', label: 'B', isCorrect: false, order: 1 },
        { questionId: tq3.id, text: '£12,570', label: 'C', isCorrect: true, order: 2 },
        { questionId: tq3.id, text: '£15,000', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: tq3.id } })

    const taxCaseText = `Sarah is a self-employed consultant. For the tax year 2024/25, her trading profit is £85,000. She also received building society interest of £2,000 (net) and dividends of £3,000 (net).

She made a personal pension contribution of £5,000 (net) and a Gift Aid donation of £1,000 (net).

Sarah has no other income or deductions.`

    const tq4 = await db.question.create({
      data: {
        workspaceId: taxWs1.id, section: 'B', type: 'CASE', order: 3, points: 4,
        text: 'What is Sarah\'s adjusted net income for the purposes of the personal allowance?',
        caseContent: taxCaseText,
        explanation: 'Adjusted net income = Trading profit (£85,000) + Gross interest (£2,000 × 100/80 = £2,500) + Gross dividends (£3,000 × 100/67.5 = £4,444) - Gross pension contribution (£5,000 × 100/80 = £6,250) - Gross Gift Aid (£1,000 × 100/80 = £1,250) = £84,444.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: tq4.id, text: '£84,444', label: 'A', isCorrect: true, order: 0 },
        { questionId: tq4.id, text: '£90,000', label: 'B', isCorrect: false, order: 1 },
        { questionId: tq4.id, text: '£82,500', label: 'C', isCorrect: false, order: 2 },
        { questionId: tq4.id, text: '£85,000', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: tq4.id } })

    // --- FR Chapters & Workspaces ---
    const frCh1 = await db.chapter.create({
      data: { subjectId: fr.id, name: 'IFRS Standards', order: 0 },
    })
    const frWs1 = await db.workspace.create({
      data: { chapterId: frCh1.id, name: 'IFRS Practice', type: 'PRACTICE', description: 'IFRS standards mock exam — 50 min', timeLimit: 3000, order: 0 },
    })
    const frWs2 = await db.workspace.create({
      data: { chapterId: frCh1.id, name: 'FR Notes', type: 'NOTEBOOK', description: 'IFRS study notes and workings', order: 1 },
    })

    const fq1 = await db.question.create({
      data: {
        workspaceId: frWs1.id, section: 'A', type: 'MCQ', order: 0, points: 2,
        text: 'Under IFRS 15, revenue from a contract with a customer is recognised when:',
        explanation: 'IFRS 15 requires revenue to be recognised when (or as) performance obligations are satisfied, i.e., when control of the goods or services transfers to the customer.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: fq1.id, text: 'Cash is received from the customer', label: 'A', isCorrect: false, order: 0 },
        { questionId: fq1.id, text: 'A performance obligation is satisfied and control transfers to the customer', label: 'B', isCorrect: true, order: 1 },
        { questionId: fq1.id, text: 'The contract is signed', label: 'C', isCorrect: false, order: 2 },
        { questionId: fq1.id, text: 'The goods are manufactured', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: fq1.id } })

    const fq2 = await db.question.create({
      data: {
        workspaceId: frWs1.id, section: 'A', type: 'MCQ', order: 1, points: 2,
        text: 'Which IFRS standard deals with the presentation of financial statements?',
        explanation: 'IAS 1 Presentation of Financial Statements sets out the overall requirements for the presentation of financial statements, including guidelines for their structure and minimum content requirements.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: fq2.id, text: 'IAS 7', label: 'A', isCorrect: false, order: 0 },
        { questionId: fq2.id, text: 'IAS 1', label: 'B', isCorrect: true, order: 1 },
        { questionId: fq2.id, text: 'IFRS 9', label: 'C', isCorrect: false, order: 2 },
        { questionId: fq2.id, text: 'IAS 16', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: fq2.id } })

    const fq3 = await db.question.create({
      data: {
        workspaceId: frWs1.id, section: 'A', type: 'MCQ', order: 2, points: 2,
        text: 'Under IAS 16, which depreciation method allocates depreciation based on the asset\'s expected usage pattern?',
        explanation: 'The units of production method allocates depreciation based on the actual usage or output of the asset, matching the expense to the pattern of economic benefits consumed.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: fq3.id, text: 'Straight-line method', label: 'A', isCorrect: false, order: 0 },
        { questionId: fq3.id, text: 'Reducing balance method', label: 'B', isCorrect: false, order: 1 },
        { questionId: fq3.id, text: 'Units of production method', label: 'C', isCorrect: true, order: 2 },
        { questionId: fq3.id, text: 'Sum of digits method', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: fq3.id } })

    // --- Audit Chapters & Workspaces ---
    const auditCh1 = await db.chapter.create({
      data: { subjectId: audit.id, name: 'Audit Framework', order: 0 },
    })
    const auditWs1 = await db.workspace.create({
      data: { chapterId: auditCh1.id, name: 'Audit Practice', type: 'PRACTICE', description: 'Audit framework mock exam — 35 min', timeLimit: 2100, order: 0 },
    })
    const auditWs2 = await db.workspace.create({
      data: { chapterId: auditCh1.id, name: 'Audit Notes', type: 'NOTEBOOK', description: 'Audit study workspace', order: 1 },
    })

    const aq1 = await db.question.create({
      data: {
        workspaceId: auditWs1.id, section: 'A', type: 'MCQ', order: 0, points: 2,
        text: 'The primary purpose of an external audit is to:',
        explanation: 'The primary objective of an external audit is to provide an independent opinion on whether the financial statements give a true and fair view, enhancing the confidence of users.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: aq1.id, text: 'Detect all fraud in the financial statements', label: 'A', isCorrect: false, order: 0 },
        { questionId: aq1.id, text: 'Provide an independent opinion on the truth and fairness of the financial statements', label: 'B', isCorrect: true, order: 1 },
        { questionId: aq1.id, text: 'Prepare the financial statements for the company', label: 'C', isCorrect: false, order: 2 },
        { questionId: aq1.id, text: 'Advise management on business strategy', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: aq1.id } })

    const aq2 = await db.question.create({
      data: {
        workspaceId: auditWs1.id, section: 'A', type: 'MCQ', order: 1, points: 2,
        text: 'Which of the following threats to auditor independence is described as a "self-interest threat"?',
        explanation: 'A self-interest threat arises when the auditor has a financial or other interest in the client that could inappropriately influence their judgment, such as holding shares in the audit client.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: aq2.id, text: 'The auditor has been the engagement partner for the client for 10 years', label: 'A', isCorrect: false, order: 0 },
        { questionId: aq2.id, text: 'The auditor holds shares in the audit client', label: 'B', isCorrect: true, order: 1 },
        { questionId: aq2.id, text: 'The auditor previously worked as CFO of the client', label: 'C', isCorrect: false, order: 2 },
        { questionId: aq2.id, text: 'The audit firm is promoting the client\'s services', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: aq2.id } })

    const aq3 = await db.question.create({
      data: {
        workspaceId: auditWs1.id, section: 'A', type: 'MCQ', order: 2, points: 2,
        text: 'Inherent risk is best defined as:',
        explanation: 'Inherent risk is the susceptibility of an assertion to a material misstatement before considering any related controls. It exists independently of the audit and is influenced by the nature of the business and its environment.',
      },
    })
    await db.questionOption.createMany({
      data: [
        { questionId: aq3.id, text: 'The risk that internal controls will not prevent or detect a misstatement', label: 'A', isCorrect: false, order: 0 },
        { questionId: aq3.id, text: 'The susceptibility of an assertion to a material misstatement before considering controls', label: 'B', isCorrect: true, order: 1 },
        { questionId: aq3.id, text: 'The risk that the auditor will not detect a misstatement', label: 'C', isCorrect: false, order: 2 },
        { questionId: aq3.id, text: 'The risk of fraud by management', label: 'D', isCorrect: false, order: 3 },
      ],
    })
    await db.answer.create({ data: { questionId: aq3.id } })

    // Create workspace states for notebook workspaces
    await db.workspaceState.create({
      data: {
        workspaceId: bizWs2.id,
        scratchpadContent: '',
        spreadsheetData: JSON.stringify({
          rows: 20,
          cols: 10,
          cells: {},
        }),
        wordDocContent: '<h1>Business Organization Notes</h1><p>Start typing your notes here...</p>',
      },
    })

    await db.workspaceState.create({
      data: {
        workspaceId: taxWs2.id,
        scratchpadContent: '',
        spreadsheetData: JSON.stringify({
          rows: 30,
          cols: 10,
          cells: {
            '0-0': 'Income',
            '0-1': 'Amount (£)',
            '1-0': 'Salary',
            '2-0': 'Trading Profit',
            '3-0': 'Interest',
            '4-0': 'Dividends',
            '5-0': 'Total Income',
          },
        }),
        wordDocContent: '<h1>Tax Computation Worksheets</h1><p>Use the spreadsheet to calculate tax liabilities...</p>',
      },
    })

    await db.workspaceState.create({
      data: {
        workspaceId: frWs2.id,
        scratchpadContent: '',
        spreadsheetData: JSON.stringify({
          rows: 20,
          cols: 10,
          cells: {},
        }),
        wordDocContent: '<h1>Financial Reporting Notes</h1><p>IFRS study notes and workings...</p>',
      },
    })

    await db.workspaceState.create({
      data: {
        workspaceId: auditWs2.id,
        scratchpadContent: '',
        spreadsheetData: JSON.stringify({
          rows: 20,
          cols: 10,
          cells: {},
        }),
        wordDocContent: '<h1>Audit & Assurance Notes</h1><p>Audit framework study notes...</p>',
      },
    })

    console.log('[Seed API] Database seeded successfully, userId:', user.id)
    return NextResponse.json({ 
      message: 'Database seeded successfully', 
      userId: user.id,
      stats: {
        subjects: 4,
        chapters: 5,
        workspaces: 8,
        questions: 15,
      }
    })
  } catch (error) {
    console.error('[Seed API] Error:', error)
    const message = error instanceof Error ? error.message : 'Failed to seed database'
    return NextResponse.json({ error: message, detail: String(error) }, { status: 500 })
  }
}
