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
