// MCQ Auto-Detection Parser
// Parses raw pasted text and extracts structured questions with options and answer keys

export interface ParsedOption {
  label: string
  text: string
}

export interface ParsedQuestion {
  text: string
  options: ParsedOption[]
  correctAnswer?: string // label like "A", "B", etc.
  explanation?: string
  section?: string // "A", "B", "C"
  caseContent?: string // For case study questions
  type: 'MCQ' | 'MULTI_RESPONSE' | 'FILL_BLANK' | 'NUMBER_ENTRY' | 'DROPDOWN'
  points: number
  order: number
}

export interface ParseResult {
  questions: ParsedQuestion[]
  sections: { A: number; B: number; C: number }
  errors: string[]
  warnings: string[]
}

// Detect answer key patterns
function extractAnswerKey(text: string): Record<number, string> {
  const keyMap: Record<number, string> = {}
  const lines = text.split('\n')

  for (const line of lines) {
    // "Answer: B", "Correct answer: C", "Answer is D", "Ans: A"
    let match = line.match(/(?:answer|correct\s*answer|ans)\s*(?:is|:)\s*[:\-]?\s*([A-E])/i)
    if (match) {
      // Try to find question number context
      const qMatch = line.match(/(?:q|question|#)\s*(\d+)/i) || line.match(/^(\d+)\s*[.\)\-]/)
      if (qMatch) {
        keyMap[parseInt(qMatch[1])] = match[1].toUpperCase()
      }
      continue
    }

    // [KEY: B] explicit marker
    match = line.match(/\[KEY:\s*([A-E])\]/i)
    if (match) {
      const qMatch = line.match(/(?:q|question|#)\s*(\d+)/i) || line.match(/^(\d+)\s*[.\)\-]/)
      if (qMatch) {
        keyMap[parseInt(qMatch[1])] = match[1].toUpperCase()
      }
      continue
    }

    // [NUMKEY: 42] for number entry
    match = line.match(/\[NUMKEY:\s*([\d.]+)\]/i)
    if (match) {
      const qMatch = line.match(/(?:q|question|#)\s*(\d+)/i) || line.match(/^(\d+)\s*[.\)\-]/)
      if (qMatch) {
        keyMap[parseInt(qMatch[1])] = match[1]
      }
    }
  }

  // Also scan for answer key sections at end of document
  const keySectionMatch = text.match(/(?:answer\s*key|answers|answer\s*sheet|correct\s*answers?)[\s\S]*?(?=^$|\n\n)/im)
  if (keySectionMatch) {
    const keySection = keySectionMatch[0]
    const keyLines = keySection.split('\n')
    for (const kl of keyLines) {
      // "1. B", "1-B", "1) B", "Q1: B"
      const km = kl.match(/(?:q|question)?\s*(\d+)\s*[.\)\-:]\s*([A-E])/i)
      if (km) {
        keyMap[parseInt(km[1])] = km[2].toUpperCase()
      }
    }
  }

  return keyMap
}

// Detect explanation patterns
function extractExplanations(text: string): Record<number, string> {
  const explainMap: Record<number, string> = {}
  const lines = text.split('\n')

  let currentQ: number | null = null
  let currentExplanation: string[] = []

  for (const line of lines) {
    // Detect explanation start
    const explainMatch = line.match(/(?:explanation|rationale|solution|reasoning)\s*[:\-]/i)
    if (explainMatch) {
      // Check if there's a question number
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

    // If we're collecting explanation text
    if (currentQ !== null && currentExplanation.length > 0) {
      if (line.trim() === '' || line.match(/^\d+\s*[.\)\-]/) || line.match(/^(?:q|question)\s*\d+/i)) {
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

// Split text into question blocks
function splitIntoBlocks(text: string): string[] {
  // First, try to detect sections
  const sectionPattern = /(?:section\s*[ABC])/i
  const blocks: string[] = []
  let current = ''

  const lines = text.split('\n')
  for (const line of lines) {
    // Detect question starts
    const isQuestionStart = line.match(/^(?:Q?\d+[\.\)\-]\s|(?:Question|Q)\s*\d+)/i)
    // But not if it's inside an option like "A) ..."

    if (isQuestionStart && current.trim()) {
      blocks.push(current.trim())
      current = line + '\n'
    } else {
      current += line + '\n'
    }
  }

  if (current.trim()) {
    blocks.push(current.trim())
  }

  return blocks.length > 0 ? blocks : [text]
}

// Parse options from question text
function parseOptions(text: string): { options: ParsedOption[]; questionText: string } {
  const options: ParsedOption[] = []
  const labels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

  // Pattern matches: A), A., A), (A), ☐, ○, ●, ☑
  const optionPatterns = [
    /^[A-H][\.\)]\s*/gm,
    /^\([A-H]\)\s*/gm,
    /^[☐○●☑]\s*/gm,
  ]

  const lines = text.split('\n')
  const questionLines: string[] = []
  let optionStarted = false

  for (const line of lines) {
    let isOption = false
    let optionLabel = ''
    let optionText = line

    // Check A) B) C) pattern
    const letterMatch = line.match(/^([A-H])[\.\)]\s*(.*)/)
    if (letterMatch) {
      isOption = true
      optionLabel = letterMatch[1]
      optionText = letterMatch[2]
    }

    // Check (A) pattern
    const parenMatch = line.match(/^\(([A-H])\)\s*(.*)/)
    if (parenMatch) {
      isOption = true
      optionLabel = parenMatch[1]
      optionText = parenMatch[2]
    }

    // Check ☐ ○ ● ☑ pattern
    const symbolMatch = line.match(/^([☐○●☑])\s*(.*)/)
    if (symbolMatch) {
      isOption = true
      // Assign label based on position
      optionLabel = labels[options.length] || String(options.length + 1)
      optionText = symbolMatch[2]
      // ☑ or ● means correct answer
      if (symbolMatch[1] === '☑' || symbolMatch[1] === '●') {
        // Mark as correct - we'll handle this later
        optionText = optionText + ' [CORRECT]'
      }
    }

    if (isOption) {
      optionStarted = true
      options.push({ label: optionLabel, text: optionText.trim() })
    } else if (!optionStarted) {
      questionLines.push(line)
    } else {
      // Text after options started but not an option - could be continuation
      if (options.length > 0) {
        options[options.length - 1].text += ' ' + line.trim()
      }
    }
  }

  return {
    options,
    questionText: questionLines.join('\n').trim()
  }
}

// Detect section from text
function detectSection(text: string): string {
  if (text.match(/section\s*c/i)) return 'C'
  if (text.match(/section\s*b/i)) return 'B'
  return 'A'
}

// Detect question type
function detectQuestionType(text: string, options: ParsedOption[]): ParsedQuestion['type'] {
  if (text.match(/(?:fill\s*in|complete\s*the|enter\s*(?:the|your))\s*(?:blank|space|box)/i)) return 'FILL_BLANK'
  if (text.match(/(?:enter|input|calculate|compute)\s*(?:the\s*)?(?:amount|number|value|figure)/i)) return 'NUMBER_ENTRY'
  if (text.match(/(?:select\s+(?:all|two|three|multiple)|choose\s+(?:all|two|three))/i)) return 'MULTI_RESPONSE'
  if (text.match(/(?:select\s+from\s+(?:the\s*)?(?:dropdown|drop-down|list))/i)) return 'DROPDOWN'
  if (options.length > 0) return 'MCQ'
  return 'MCQ'
}

// Main parse function
export function parseExamText(rawText: string): ParseResult {
  const errors: string[] = []
  const warnings: string[] = []
  const questions: ParsedQuestion[] = []
  const sections = { A: 0, B: 0, C: 0 }

  if (!rawText.trim()) {
    return { questions, sections, errors: ['No text provided'], warnings }
  }

  // Extract answer keys first
  const answerKeys = extractAnswerKey(rawText)
  const explanations = extractExplanations(rawText)

  // Remove answer key section from text to avoid parsing it as questions
  let cleanedText = rawText.replace(/(?:answer\s*key|answers|answer\s*sheet|correct\s*answers?)[\s\S]*?(?=\n{3}|$)/im, '')

  // Split into blocks
  const blocks = splitIntoBlocks(cleanedText)

  let currentSection = 'A'
  let currentCaseContent: string | undefined
  let order = 0

  for (const block of blocks) {
    // Check for section headers
    const sectionMatch = block.match(/section\s*([ABC])/i)
    if (sectionMatch && block.trim().length < 100) {
      currentSection = sectionMatch[1].toUpperCase()
      continue
    }

    // Check if this is a case study block (no options, just scenario text)
    const { options, questionText } = parseOptions(block)

    // Detect question number from the text
    const qNumMatch = block.match(/^(?:Q|Question)?\s*(\d+)\s*[.\)\-:]/i)
    const qNum = qNumMatch ? parseInt(qNumMatch[1]) : order + 1

    // Check if it's a case study (no options but has substantial text)
    if (options.length === 0 && block.length > 200 && !block.match(/^(?:Q|Question)?\s*\d+\s*[.\)\-:]/i)) {
      // This might be a case study scenario
      currentCaseContent = block.trim()
      continue
    }

    // Parse the question
    const cleanQuestionText = questionText
      .replace(/^(?:Q|Question)?\s*\d+\s*[.\)\-:]\s*/i, '')
      .replace(/\[KEY:[^\]]+\]/gi, '')
      .replace(/\[NUMKEY:[^\]]+\]/gi, '')
      .replace(/\[FILLKEY:[^\]]+\]/gi, '')
      .replace(/\[DROPKEY:[^\]]+\]/gi, '')
      .replace(/\[MATCHKEY:[^\]]+\]/gi, '')
      .replace(/\[SOLUTION:[^\]]+\]/gi, '')
      .trim()

    if (!cleanQuestionText && options.length === 0) continue

    // Handle ☐ ● ☑ markers for correct answers
    const correctFromMarker = options.find(o => o.text.includes('[CORRECT]'))
    if (correctFromMarker) {
      correctFromMarker.text = correctFromMarker.text.replace(' [CORRECT]', '')
      if (!answerKeys[qNum]) {
        answerKeys[qNum] = correctFromMarker.label
      }
    }

    const type = detectQuestionType(cleanQuestionText, options)
    const correctAnswer = answerKeys[qNum]
    const explanation = explanations[qNum]

    // Determine points
    let points = 2
    if (currentSection === 'A') points = 2
    if (currentSection === 'B' || currentSection === 'C') points = 2

    const question: ParsedQuestion = {
      text: cleanQuestionText,
      options,
      correctAnswer,
      explanation,
      section: currentSection,
      type,
      points,
      order: order++,
    }

    if (currentCaseContent && (currentSection === 'B' || currentSection === 'C')) {
      question.caseContent = currentCaseContent
      // Don't clear case content immediately - other questions in same case may need it
    }

    questions.push(question)
    sections[currentSection as keyof typeof sections]++
  }

  if (questions.length === 0) {
    warnings.push('No questions could be detected. Try formatting with numbered questions (1., 2., etc.) and lettered options (A), B), etc.)')
  }

  if (Object.keys(answerKeys).length === 0) {
    warnings.push('No answer keys detected. Add "Answer: B" after each question or an answer key section.')
  }

  return { questions, sections, errors, warnings }
}

// Quick detect if text contains parseable questions
export function hasParseableQuestions(text: string): boolean {
  const hasNumberedItems = /\d+\s*[.\)\-]\s*\w/.test(text)
  const hasLetteredOptions = /[A-E]\s*[.\)]\s*\w/.test(text)
  return hasNumberedItems && hasLetteredOptions
}
