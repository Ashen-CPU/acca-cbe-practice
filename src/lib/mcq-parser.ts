// MCQ Auto-Detection Parser v2
// Handles ACCA-style exam text with sections, case studies, tables, and multiple answer key formats

export interface ParsedOption {
  label: string
  text: string
}

export interface ParsedQuestion {
  text: string
  options: ParsedOption[]
  correctAnswer?: string // label like "A", "B", etc. or numeric/text value
  explanation?: string
  section?: string // "A", "B", "C"
  caseContent?: string // For case study questions
  caseTitle?: string // e.g. "Case Study 1: Pinefield Manufacturing"
  type: 'MCQ' | 'MULTI_RESPONSE' | 'FILL_BLANK' | 'NUMBER_ENTRY' | 'DROPDOWN' | 'OPEN_ENDED'
  points: number
  order: number
  sourceText?: string // Original text for reference
}

export interface ParseResult {
  questions: ParsedQuestion[]
  sections: { A: number; B: number; C: number }
  errors: string[]
  warnings: string[]
}

// ─── TABLE PARSING ─────────────────────────────
// Converts pipe-separated or tab-separated tables into HTML
function parseTableToHtml(tableLines: string[]): string {
  if (tableLines.length === 0) return ''

  const separator = tableLines[0].includes('|') ? '|' : '\t'
  const rows: string[][] = []

  for (const line of tableLines) {
    // Skip separator lines like |---|---|
    if (line.match(/^[\s|:\-]+$/)) continue
    const cells = separator === '|'
      ? line.split('|').map(c => c.trim()).filter(c => c !== '')
      : line.split('\t').map(c => c.trim())
    if (cells.length > 0) rows.push(cells)
  }

  if (rows.length === 0) return ''

  let html = '<table class="exam-table">'
  rows.forEach((row, rowIdx) => {
    html += '<tr>'
    const tag = rowIdx === 0 ? 'th' : 'td'
    row.forEach(cell => {
      html += `<${tag}>${cell}</${tag}>`
    })
    html += '</tr>'
  })
  html += '</table>'
  return html
}

// Detect if a line is a table row (pipe or tab separated with multiple columns)
function isTableRow(line: string): boolean {
  if (line.includes('|')) {
    const parts = line.split('|').filter(p => p.trim() !== '')
    return parts.length >= 2
  }
  if (line.includes('\t')) {
    const parts = line.split('\t').filter(p => p.trim() !== '')
    return parts.length >= 2
  }
  return false
}

// Check if a line is a table separator (|---|---|)
function isTableSeparator(line: string): boolean {
  return /^\|?[\s:\-|]+\|?$/.test(line.trim())
}

// ─── ANSWER KEY EXTRACTION ─────────────────────
function extractAnswerKeys(text: string): Record<number, string> {
  const keyMap: Record<number, string> = {}

  // 1. Inline keys: [KEY: B], [NUMKEY: 33.3], [FILLKEY: asset], [KEY: open]
  const inlineKeyPatterns = [
    /\[KEY:\s*([A-E](?:\s*[,\-]\s*[A-E])*)\]/gi,
    /\[NUMKEY:\s*([\d.,]+)\]/gi,
    /\[FILLKEY:\s*([^\]]+)\]/gi,
    /\[DROPKEY:\s*([^\]]+)\]/gi,
    /\[KEY:\s*open\]/gi,
  ]

  // Track which line each inline key appears on so we can assign question numbers
  const lines = text.split('\n')
  let questionCounter = 0
  const lineQuestionMap: Record<number, number> = {} // line index -> question number

  for (let i = 0; i < lines.length; i++) {
    // Detect question starts for numbering
    if (lines[i].match(/^[A-H][\.\)]\s/) || lines[i].match(/^\(|^☐|^○/)) {
      // This is an option line, not a question start
    } else if (isQuestionStart(lines[i])) {
      questionCounter++
      lineQuestionMap[i] = questionCounter
    }
    // Also track KEY lines that follow questions
    if (lines[i].match(/\[KEY:/i) || lines[i].match(/\[NUMKEY:/i) || lines[i].match(/\[FILLKEY:/i) || lines[i].match(/\[DROPKEY:/i)) {
      if (!lineQuestionMap[i]) {
        // Assign to the most recent question
        lineQuestionMap[i] = questionCounter
      }
    }
  }

  // Extract inline keys with question number mapping
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const qNum = lineQuestionMap[i]
    if (!qNum) continue

    let match: RegExpExecArray | null

    // [KEY: B] or [KEY: A,C]
    const keyPattern = /\[KEY:\s*([A-E](?:\s*[,\-]\s*[A-E])*)\]/gi
    while ((match = keyPattern.exec(line)) !== null) {
      keyMap[qNum] = match[1].replace(/\s/g, '')
    }

    // [NUMKEY: 33.3]
    const numPattern = /\[NUMKEY:\s*([\d.,]+)\]/gi
    while ((match = numPattern.exec(line)) !== null) {
      keyMap[qNum] = match[1]
    }

    // [FILLKEY: asset]
    const fillPattern = /\[FILLKEY:\s*([^\]]+)\]/gi
    while ((match = fillPattern.exec(line)) !== null) {
      keyMap[qNum] = match[1].trim()
    }

    // [KEY: open]
    const openPattern = /\[KEY:\s*open\]/gi
    while ((match = openPattern.exec(line)) !== null) {
      keyMap[qNum] = 'open'
    }
  }

  // 2. Bottom answer key section: "Answer Key:\n1-B, 2-B, 3-33.3, ..."
  const answerKeySection = text.match(/(?:Answer\s*Key|Answers|Answer\s*Sheet|Correct\s*Answers?)\s*[:\-]?\s*\n?([\s\S]*?)(?:\n{3}|$)/i)
  if (answerKeySection) {
    const keyText = answerKeySection[1]
    // Pattern: "1-B", "1. B", "1) B", "Q1: B"
    // Also handles: "3-33.3" (numeric), "5-asset" (text), "7-A,C" (multi-response)
    const keyLinePattern = /(?:Q|Question|#)?\s*(\d+)\s*[.\)\-:]\s*([A-Ea-e](?:\s*[,\-]\s*[A-Ea-e])*|[\d.,]+|\w+[\w\s]*?)(?:\s*[,\n]|$)/g
    let km: RegExpExecArray | null
    while ((km = keyLinePattern.exec(keyText)) !== null) {
      const num = parseInt(km[1])
      let val = km[2].trim()
      // Normalize letter answers to uppercase (handles both "B" and "A,C")
      if (val.match(/^[A-Ea-e](\s*[,\-]\s*[A-Ea-e])*$/)) val = val.toUpperCase().replace(/\s/g, '')
      keyMap[num] = val
    }
  }

  return keyMap
}

// ─── SECTION DETECTION ─────────────────────────
interface SectionBoundary {
  section: string // "A", "B", "C"
  title: string
  startLine: number
}

function detectSections(lines: string[]): SectionBoundary[] {
  const boundaries: SectionBoundary[] = []
  const sectionPattern = /(?:^|\n)\s*[-=]{2,}\s*\n\s*(Section\s*([ABC]))\s*[-—]*\s*(.*?)\s*\n\s*[-=]{2,}/i
  const simpleSectionPattern = /Section\s*([ABC])\s*[-—:]*\s*(.*)/i

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    // Check for "--- Section A ---" style
    const dashedMatch = line.match(/^[-=]{2,}\s*Section\s*([ABC])\s*[-—:]*(.*?)[-=]*$/i)
    if (dashedMatch) {
      boundaries.push({
        section: dashedMatch[1].toUpperCase(),
        title: dashedMatch[2]?.trim() || `Section ${dashedMatch[1].toUpperCase()}`,
        startLine: i,
      })
      continue
    }
    // Check for "Section A — Objective Test Questions" style
    const simpleMatch = line.match(/^Section\s*([ABC])\s*[-—:]*\s*(.*)/i)
    if (simpleMatch && line.length < 200) {
      boundaries.push({
        section: simpleMatch[1].toUpperCase(),
        title: simpleMatch[2]?.trim() || `Section ${simpleMatch[1].toUpperCase()}`,
        startLine: i,
      })
    }
  }

  // If no sections found, default to Section A
  if (boundaries.length === 0) {
    boundaries.push({ section: 'A', title: 'Section A', startLine: 0 })
  }

  return boundaries
}

// ─── CASE STUDY DETECTION ──────────────────────
interface CaseStudy {
  title: string
  content: string // With tables converted to HTML
  startLine: number
  endLine: number
}

function detectCaseStudies(lines: string[]): CaseStudy[] {
  const studies: CaseStudy[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    // Match: "Case Study 1: Title" or "Case Study 1 - Title"
    const caseMatch = line.match(/^Case\s*Study\s*(\d+)\s*[:\-—]\s*(.*)/i)
    if (caseMatch) {
      const title = `Case Study ${caseMatch[1]}: ${caseMatch[2].trim()}`
      const startLine = i

      // Collect all content until the next case study, section, or answer key
      const contentLines: string[] = []
      let endLine = i + 1
      let tableBuffer: string[] = []
      let inTable = false

      for (let j = i + 1; j < lines.length; j++) {
        const jline = lines[j].trim()
        // Stop conditions
        if (jline.match(/^Case\s*Study\s*\d+/i)) break
        if (jline.match(/^Section\s*[ABC]/i)) break
        if (jline.match(/^Answer\s*Key/i)) break
        if (isQuestionStart(jline) && contentLines.length > 0) break

        // Table detection
        if (isTableRow(jline) || isTableSeparator(jline)) {
          if (!inTable) inTable = true
          tableBuffer.push(jline)
        } else {
          // Flush table buffer
          if (inTable && tableBuffer.length > 0) {
            contentLines.push(parseTableToHtml(tableBuffer))
            tableBuffer = []
            inTable = false
          }
          contentLines.push(jline)
        }
        endLine = j
      }

      // Flush remaining table
      if (tableBuffer.length > 0) {
        contentLines.push(parseTableToHtml(tableBuffer))
      }

      studies.push({
        title,
        content: contentLines.filter(l => l.trim()).join('\n'),
        startLine,
        endLine,
      })
    }
  }

  return studies
}

// ─── QUESTION START DETECTION ──────────────────
function isQuestionStart(line: string): boolean {
  const trimmed = line.trim()
  // "1. What is..." or "1) What is..." or "Q1. What is..."
  if (trimmed.match(/^(?:Q\s*)?\d+\s*[.\)\-:]\s/)) return true
  if (trimmed.match(/^Question\s*\d+/i)) return true
  return false
}

// ─── OPTION PARSING ────────────────────────────
function parseOptions(text: string): { options: ParsedOption[]; questionText: string; hasMultiResponse: boolean } {
  const options: ParsedOption[] = []
  const lines = text.split('\n')
  const questionLines: string[] = []
  let optionStarted = false
  let hasMultiResponse = false

  for (const line of lines) {
    let isOption = false
    let optionLabel = ''
    let optionText = line

    // A) or A. pattern
    const letterMatch = line.match(/^([A-H])[\.\)]\s*(.*)/)
    if (letterMatch) {
      isOption = true
      optionLabel = letterMatch[1]
      optionText = letterMatch[2]
    }

    // (A) pattern
    const parenMatch = line.match(/^\(([A-H])\)\s*(.*)/)
    if (parenMatch) {
      isOption = true
      optionLabel = parenMatch[1]
      optionText = parenMatch[2]
    }

    // ☐ ○ ● ☑ pattern
    const symbolMatch = line.match(/^([☐○●☑])\s*(.*)/)
    if (symbolMatch) {
      isOption = true
      optionLabel = String.fromCharCode(65 + options.length) // A, B, C...
      optionText = symbolMatch[2]
      if (symbolMatch[1] === '☑' || symbolMatch[1] === '●') {
        optionText = optionText + ' [CORRECT]'
      }
    }

    if (isOption) {
      optionStarted = true
      // Check for multi-response markers
      if (optionText.includes('[CORRECT]')) {
        // Count how many are marked correct
      }
      options.push({ label: optionLabel, text: optionText.trim() })
    } else if (!optionStarted) {
      questionLines.push(line)
    } else {
      // Text after options - could be continuation of last option
      if (options.length > 0 && line.trim()) {
        options[options.length - 1].text += ' ' + line.trim()
      }
    }
  }

  // Check if multiple options are marked correct (multi-response)
  const correctCount = options.filter(o => o.text.includes('[CORRECT]')).length
  if (correctCount > 1) hasMultiResponse = true

  // Clean up [CORRECT] markers
  options.forEach(o => {
    o.text = o.text.replace(' [CORRECT]', '')
  })

  return { options, questionText: questionLines.join('\n').trim(), hasMultiResponse }
}

// ─── QUESTION TYPE DETECTION ──────────────────
function detectQuestionType(
  text: string,
  options: ParsedOption[],
  correctAnswer?: string,
  hasMultiResponse?: boolean
): ParsedQuestion['type'] {
  // Open-ended
  if (correctAnswer === 'open') return 'OPEN_ENDED'
  // Multi-response from options or answer key
  if (hasMultiResponse) return 'MULTI_RESPONSE'
  if (correctAnswer && correctAnswer.includes(',')) return 'MULTI_RESPONSE'
  // Fill in blank
  if (text.match(/(?:fill\s*in|complete\s*the|enter\s*(?:the\s*)?(?:blank|space|box)|called\s+______)/i)) return 'FILL_BLANK'
  if (correctAnswer && !correctAnswer.match(/^[A-E]$/) && !correctAnswer.match(/^[\d.,]+$/) && correctAnswer !== 'open') return 'FILL_BLANK'
  // Number entry
  if (text.match(/(?:enter|input|calculate|compute|what\s+is\s+the\s+(?:value|amount|figure|number))/i) && options.length === 0) return 'NUMBER_ENTRY'
  if (correctAnswer && correctAnswer.match(/^[\d.,]+$/) && options.length === 0) return 'NUMBER_ENTRY'
  // Dropdown
  if (text.match(/(?:select\s+from\s+(?:the\s*)?(?:dropdown|drop-down|list))/i)) return 'DROPDOWN'
  // Multi-response keywords
  if (text.match(/(?:select\s+(?:all|two|three|multiple)|choose\s+(?:all|two|three)|which\s+(?:two|three|multiple))/i)) return 'MULTI_RESPONSE'
  // Default MCQ if has options
  if (options.length > 0) return 'MCQ'
  // Number entry fallback
  if (options.length === 0) return 'NUMBER_ENTRY'
  return 'MCQ'
}

// ─── EXPLANATION EXTRACTION ────────────────────
function extractExplanations(text: string): Record<number, string> {
  const explainMap: Record<number, string> = {}
  const lines = text.split('\n')
  let currentQ: number | null = null
  let currentExplanation: string[] = []

  for (const line of lines) {
    const explainMatch = line.match(/(?:explanation|rationale|solution|reasoning)\s*[:\-]/i)
    if (explainMatch) {
      const qMatch = line.match(/(?:q|question|#)\s*(\d+)/i)
      const content = line.replace(/(?:explanation|rationale|solution|reasoning)\s*[:\-]\s*/i, '').trim()
      if (qMatch) {
        if (currentQ !== null && currentExplanation.length > 0) {
          explainMap[currentQ] = currentExplanation.join(' ')
        }
        currentQ = parseInt(qMatch[1])
        currentExplanation = content ? [content] : []
      } else if (currentQ !== null) {
        currentExplanation.push(content)
      }
      continue
    }

    if (currentQ !== null && currentExplanation.length > 0) {
      if (line.trim() === '' || isQuestionStart(line)) {
        explainMap[currentQ] = currentExplanation.join(' ').trim()
        currentQ = null
        currentExplanation = []
      } else {
        currentExplanation.push(line.trim())
      }
    }
  }

  if (currentQ !== null && currentExplanation.length > 0) {
    explainMap[currentQ] = currentExplanation.join(' ').trim()
  }

  return explainMap
}

// ─── FORMAT QUESTION TEXT (handle tables, clean up) ───
function formatQuestionText(rawText: string): string {
  const lines = rawText.split('\n')
  const resultLines: string[] = []
  let tableBuffer: string[] = []
  let inTable = false

  for (const line of lines) {
    if (isTableRow(line) || isTableSeparator(line)) {
      if (!inTable) inTable = true
      tableBuffer.push(line)
    } else {
      if (inTable) {
        resultLines.push(parseTableToHtml(tableBuffer))
        tableBuffer = []
        inTable = false
      }
      resultLines.push(line)
    }
  }

  if (tableBuffer.length > 0) {
    resultLines.push(parseTableToHtml(tableBuffer))
  }

  return resultLines.join('\n')
}

// ─── MAIN PARSE FUNCTION ──────────────────────
export function parseExamText(rawText: string): ParseResult {
  const errors: string[] = []
  const warnings: string[] = []
  const questions: ParsedQuestion[] = []
  const sections = { A: 0, B: 0, C: 0 }

  if (!rawText.trim()) {
    return { questions, sections, errors: ['No text provided'], warnings }
  }

  // Pre-process: normalize line endings
  const normalizedText = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = normalizedText.split('\n')

  // Extract answer keys first
  const answerKeys = extractAnswerKeys(normalizedText)
  const explanations = extractExplanations(normalizedText)

  // Detect sections and case studies
  const sectionBoundaries = detectSections(lines)
  const caseStudies = detectCaseStudies(lines)

  // Remove answer key section, section headers, and case study titles from question parsing
  let cleanedText = normalizedText
    .replace(/Answer\s*Key\s*[:\-]?\s*[\s\S]*?(?:\n{3}|$)/i, '')
    .replace(/^[-=]{2,}\s*Section\s*[ABC][\s\S]*?[-=]{2,}\s*$/gim, '')

  // Also remove lines that are just section headers
  const cleanedLines = cleanedText.split('\n').filter(line => {
    const trimmed = line.trim()
    // Remove section headers
    if (trimmed.match(/^Section\s*[ABC]\s*[-—:]?\s*(Objective|Case|Constructed)?/i) && trimmed.length < 150) return false
    // Remove standalone dashes
    if (trimmed.match(/^[-=]{3,}$/)) return false
    // Remove "Answer Key:" header
    if (trimmed.match(/^Answer\s*Key/i)) return false
    return true
  })

  // Now split into question blocks
  // A question block starts when we see a question start pattern and ends when we see the next one
  const blocks: { text: string; lineIndex: number }[] = []
  let currentBlock = ''
  let currentBlockStart = 0

  for (let i = 0; i < cleanedLines.length; i++) {
    const line = cleanedLines[i].trim()

    if (isQuestionStart(line) && currentBlock.trim()) {
      blocks.push({ text: currentBlock.trim(), lineIndex: currentBlockStart })
      currentBlock = line + '\n'
      currentBlockStart = i
    } else {
      currentBlock += line + '\n'
    }
  }

  if (currentBlock.trim()) {
    blocks.push({ text: currentBlock.trim(), lineIndex: currentBlockStart })
  }

  // If no blocks found, try parsing the whole text as one
  if (blocks.length === 0 && cleanedText.trim()) {
    blocks.push({ text: cleanedText.trim(), lineIndex: 0 })
  }

  // Process each block
  let questionOrder = 0
  let currentSection = 'A'
  let currentCaseContent: string | undefined
  let currentCaseTitle: string | undefined

  for (const block of blocks) {
    const blockLines = block.text.split('\n')

    // Determine section for this block based on line position
    for (const sb of sectionBoundaries) {
      // Rough mapping: if the block's line index is after this section boundary
      // We use the original line positions
    }

    // Check if this block is a case study header/content (no question)
    // Case studies are detected separately - we match them by proximity
    let matchedCase: CaseStudy | undefined
    for (const cs of caseStudies) {
      // If this block's content overlaps with a case study
      if (block.text.includes(cs.title) || (cs.startLine <= block.lineIndex + 5 && cs.endLine >= block.lineIndex - 5)) {
        matchedCase = cs
      }
    }

    // Parse options from the block
    const { options, questionText, hasMultiResponse } = parseOptions(block.text)

    // Get question number
    const qNumMatch = block.text.match(/^(?:Q|Question)?\s*(\d+)\s*[.\)\-:]/i)
    const qNum = qNumMatch ? parseInt(qNumMatch[1]) : questionOrder + 1

    // Clean question text
    let cleanQuestionText = questionText
      .replace(/^(?:Q|Question)?\s*\d+\s*[.\)\-:]\s*/i, '')
      .replace(/\[KEY:[^\]]+\]/gi, '')
      .replace(/\[NUMKEY:[^\]]+\]/gi, '')
      .replace(/\[FILLKEY:[^\]]+\]/gi, '')
      .replace(/\[DROPKEY:[^\]]+\]/gi, '')
      .replace(/\[SOLUTION:[^\]]+\]/gi, '')
      .trim()

    // Skip empty blocks or blocks that are just case study titles
    if (!cleanQuestionText && options.length === 0) {
      // This might be a case study content block
      if (block.text.length > 50) {
        // Check if it's a case study
        for (const cs of caseStudies) {
          if (block.text.includes(cs.title) || block.text.includes(cs.content.substring(0, 50))) {
            currentCaseContent = cs.content
            currentCaseTitle = cs.title
            break
          }
        }
      }
      continue
    }

    // Determine section based on case study association
    if (matchedCase) {
      currentCaseContent = matchedCase.content
      currentCaseTitle = matchedCase.title
      // Case studies are typically in Section B or C
      currentSection = 'B'
    }

    // Check section boundaries
    for (const sb of sectionBoundaries) {
      if (block.lineIndex >= sb.startLine) {
        currentSection = sb.section
      }
    }

    // Handle ☐ ● ☑ markers for correct answers
    const correctFromMarker = options.find(o => o.text.includes('[CORRECT]'))
    if (correctFromMarker) {
      correctFromMarker.text = correctFromMarker.text.replace(' [CORRECT]', '')
      if (!answerKeys[qNum]) {
        answerKeys[qNum] = correctFromMarker.label
      }
    }

    // If multiple ☑ markers, combine them
    const allCorrectMarkers = options.filter(o => o.text.includes('[CORRECT]'))
    if (allCorrectMarkers.length > 1) {
      const combinedLabels = allCorrectMarkers.map(o => o.label).join(',')
      if (!answerKeys[qNum]) {
        answerKeys[qNum] = combinedLabels
      }
      allCorrectMarkers.forEach(o => {
        o.text = o.text.replace(' [CORRECT]', '')
      })
    }

    // Format question text with tables
    cleanQuestionText = formatQuestionText(cleanQuestionText)

    const correctAnswer = answerKeys[qNum]
    const explanation = explanations[qNum]
    const type = detectQuestionType(cleanQuestionText, options, correctAnswer, hasMultiResponse)

    // Determine points
    let points = 2
    if (currentSection === 'C') points = 4
    else if (currentSection === 'B') points = 2
    if (type === 'OPEN_ENDED') points = 4
    if (type === 'MULTI_RESPONSE') points = 2

    const question: ParsedQuestion = {
      text: cleanQuestionText,
      options,
      correctAnswer,
      explanation,
      section: currentSection,
      type,
      points,
      order: questionOrder++,
      sourceText: block.text,
    }

    if (currentCaseContent && (currentSection === 'B' || currentSection === 'C')) {
      question.caseContent = currentCaseContent
      question.caseTitle = currentCaseTitle
    }

    questions.push(question)
    sections[currentSection as keyof typeof sections]++

    // Don't clear case content immediately - other questions may need it
  }

  if (questions.length === 0) {
    warnings.push('No questions could be detected. Try formatting with numbered questions (1., 2., etc.) and lettered options (A), B), etc.)')
  }

  if (Object.keys(answerKeys).length === 0) {
    warnings.push('No answer keys detected. Add [KEY: B] after each question, or an answer key section at the end.')
  }

  const answeredQuestions = questions.filter(q => q.correctAnswer)
  if (answeredQuestions.length < questions.length) {
    warnings.push(`${questions.length - answeredQuestions.length} question(s) without answer keys detected.`)
  }

  return { questions, sections, errors, warnings }
}

// Quick detect if text contains parseable questions
export function hasParseableQuestions(text: string): boolean {
  // Check for numbered items
  const hasNumberedItems = /^(?:Q\s*)?\d+\s*[.\)\-:]\s/m.test(text)
  // Check for lettered options
  const hasLetteredOptions = /^[A-E]\s*[.\)]\s/m.test(text)
  // Check for answer key patterns
  const hasAnswerKey = /\[KEY:/i.test(text) || /Answer\s*Key/i.test(text)
  // Check for case study
  const hasCaseStudy = /Case\s*Study/i.test(text)

  return hasNumberedItems || (hasCaseStudy && hasAnswerKey) || hasLetteredOptions
}
