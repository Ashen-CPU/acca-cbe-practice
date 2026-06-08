---
Task ID: bugfix-batch-1
Agent: main
Task: Fix critical bugs reported by user - Calculator, Parser, Import, Navigator, Eraser, Word Processor, Spreadsheet

Work Log:
- Rewrote MCQ Parser to handle ACCA exam format with sections, case studies, tables, all answer key formats
- Added file upload to Import View (drag & drop + file picker)
- Rewrote Calculator as expression-based with keyboard support, % operator, blinking cursor
- Added keyboard navigation (arrow keys) in exam view
- Added selective Eraser tool for highlights (click to remove individual)
- Added Ctrl+U underline + table insertion in Word Processor
- Fixed case study and question text rendering with HTML tables
- Fixed spreadsheet data loading in notebook view
- Build verified successfully

Stage Summary:
- All 10 reported issues addressed
- Parser handles full ACCA exam format
- Calculator works with keyboard, %, blinking cursor
- Navigator supports arrow keys, Eraser is selective, Ctrl+U works

---
Task ID: structural-refactor
Agent: main
Task: Unified tool system across all workspace views + highlight persistence fix

Work Log:
- Audited current state: Structural refactor from previous session already in place (all 4 tools in both views via Zustand)
- Verified build passes cleanly
- Identified remaining bug: Highlights/strikethroughs are DOM-only, lost when navigating between questions
- Fixed: Added annotatedHtmlRef (Map<string, string>) to store annotated HTML per question
- Fixed: saveCurrentAnnotations() captures question text + case study text innerHTML
- Fixed: navigateQuestion() saves annotations before switching questions
- Fixed: QuestionDisplay now uses annotatedHtmlMap.get(q.id) || question.text for rendering
- Fixed: Case study panel also supports highlight/strikethrough/eraser with persistence
- Fixed: onAnnotationChange() called after every highlight, strikethrough, and erase action
- Verified all tool state flows are consistent across PracticeView (floating panels) and NotebookView (tabs)
- Build verified successfully

Stage Summary:
- Highlight persistence bug fixed — annotations survive question navigation
- All 4 tools (Calculator, Scratchpad, Spreadsheet, Word Processor) confirmed working identically in both views
- Both views share Zustand state for all tool data
- Case study text now supports highlight/strikethrough/eraser too
