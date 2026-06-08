'use client'

import { useState, useRef } from 'react'
import { parseExamText, hasParseableQuestions, type ParsedQuestion } from '@/lib/mcq-parser'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft, Upload, AlertTriangle, CheckCircle2, FileText, Sparkles, FileUp } from 'lucide-react'
import { motion } from 'framer-motion'

interface ImportViewProps {
  workspaceId: string
  workspaceName: string
  onImportComplete: () => void
  onBack: () => void
}

export function ImportView({ workspaceId, workspaceName, onImportComplete, onBack }: ImportViewProps) {
  const [rawText, setRawText] = useState('')
  const [parsedResult, setParsedResult] = useState<ReturnType<typeof parseExamText> | null>(null)
  const [importing, setImporting] = useState(false)
  const [step, setStep] = useState<'paste' | 'preview' | 'done'>('paste')
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleParse = () => {
    const result = parseExamText(rawText)
    setParsedResult(result)
    setStep('preview')
  }

  const handleFileUpload = async (file: File) => {
    try {
      const text = await file.text()
      setRawText(text)
    } catch (error) {
      console.error('File read error:', error)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFileUpload(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFileUpload(file)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(true)
  }

  const handleDragLeave = () => {
    setDragActive(false)
  }

  const handleImport = async () => {
    if (!parsedResult || parsedResult.questions.length === 0) return
    setImporting(true)

    try {
      // Create questions via API
      for (const q of parsedResult.questions) {
        await fetch('/api/crud', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'createQuestion',
            data: {
              workspaceId,
              section: q.section || 'A',
              type: q.type,
              text: q.text,
              caseContent: q.caseContent || null,
              correctAnswer: q.correctAnswer || null,
              explanation: q.explanation || null,
              points: q.points,
              order: q.order,
              options: q.options.map((opt, idx) => ({
                text: opt.text,
                label: opt.label,
                isCorrect: opt.label === q.correctAnswer || (q.correctAnswer?.includes(',') && q.correctAnswer?.split(',').includes(opt.label)),
                order: idx,
              })),
            },
          }),
        })
      }
      setStep('done')
    } catch (error) {
      console.error('Import error:', error)
    } finally {
      setImporting(false)
    }
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen bg-[#0a0f1a] flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Import Complete!</h2>
          <p className="text-slate-400 mb-6">
            {parsedResult?.questions.length} questions imported into {workspaceName}
          </p>
          <Button onClick={onImportComplete} className="bg-emerald-600 hover:bg-emerald-500 text-white w-full">
            Start Practicing
          </Button>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0f1a]">
      {/* Header */}
      <div className="bg-slate-900/80 border-b border-slate-800 sticky top-0 z-30 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onBack} className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <div>
              <h1 className="text-sm font-semibold text-white">Import Questions</h1>
              <p className="text-xs text-slate-500">{workspaceName}</p>
            </div>
          </div>
          {step === 'preview' && (
            <Button variant="ghost" size="sm" onClick={() => setStep('paste')} className="text-slate-400 hover:text-white">
              Edit Text
            </Button>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {step === 'paste' && (
          <div>
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400" /> Import Exam Questions
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Paste text or upload a file. Our parser auto-detects questions, options, answer keys, sections, case studies, and tables.
              </p>
            </div>

            {/* File Upload Zone */}
            <div
              className={`mb-4 border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                dragActive
                  ? 'border-emerald-500 bg-emerald-500/5'
                  : 'border-slate-700 bg-slate-900/30 hover:border-slate-600 hover:bg-slate-900/50'
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.text"
                onChange={handleFileChange}
                className="hidden"
              />
              <FileUp className={`w-8 h-8 mx-auto mb-2 ${dragActive ? 'text-emerald-400' : 'text-slate-500'}`} />
              <p className="text-sm font-medium text-slate-300">
                {dragActive ? 'Drop your file here' : 'Drop a .txt or .md file here, or click to browse'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supports .txt and .markdown files
              </p>
            </div>

            <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 mb-4">
              <h3 className="text-sm font-medium text-slate-300 mb-2">Supported formats:</h3>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <p className="font-medium text-slate-300 mb-1">Question formats:</p>
                  <p>1. Question text</p>
                  <p>Q1. Question text</p>
                  <p>1) Question text</p>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <p className="font-medium text-slate-300 mb-1">Option formats:</p>
                  <p>A) Option text</p>
                  <p>A. Option text</p>
                  <p>(A) Option text</p>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <p className="font-medium text-slate-300 mb-1">Answer keys (inline):</p>
                  <p>[KEY: B] &nbsp; [NUMKEY: 33.3]</p>
                  <p>[FILLKEY: asset] &nbsp; [KEY: open]</p>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-2">
                  <p className="font-medium text-slate-300 mb-1">Answer keys (bottom):</p>
                  <p>1-B, 2-B, 3-33.3</p>
                  <p>1. B &nbsp; 2. B &nbsp; 3. 33.3</p>
                </div>
              </div>
            </div>

            <Textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`ACCA PM (F5) — Performance Management
Practice Exam — All Question Types
---
Section A — Objective Test Questions
1. A company produces a single product. Budgeted sales are 10,000 units...
A) 4,000 units
B) 6,000 units
C) 5,000 units
D) 8,000 units
[KEY: B]

2. What is the margin of safety as a percentage?
[KEY: 33.3]
[NUMKEY: 33.3]

---
Section B — Case Study Questions
Case Study 1: Pinefield Manufacturing
Pinefield Manufacturing Co produces three products...

---
Answer Key:
1-B, 2-B, 3-33.3`}
              className="min-h-[400px] bg-slate-900/30 border-slate-800 text-slate-200 font-mono text-sm placeholder-slate-600 focus-visible:ring-emerald-500"
            />

            <div className="flex items-center justify-between mt-4">
              <div className="text-sm text-slate-500">
                {rawText.length > 0 && (
                  <span className="flex items-center gap-1">
                    {hasParseableQuestions(rawText) ? (
                      <><Sparkles className="w-4 h-4 text-emerald-400" /> Questions detected</>
                    ) : (
                      <><AlertTriangle className="w-4 h-4 text-amber-400" /> No questions detected yet</>
                    )}
                  </span>
                )}
              </div>
              <Button onClick={handleParse} disabled={rawText.trim().length < 20}
                className="bg-emerald-600 hover:bg-emerald-500 text-white">
                <Upload className="w-4 h-4 mr-2" /> Parse & Preview
              </Button>
            </div>
          </div>
        )}

        {step === 'preview' && parsedResult && (
          <div>
            {/* Parse Summary */}
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-3">
                <Sparkles className="w-5 h-5 text-emerald-400" /> Detected Questions
              </h2>
              <div className="grid grid-cols-4 gap-3">
                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-emerald-400">{parsedResult.questions.length}</p>
                  <p className="text-xs text-slate-500">Questions</p>
                </div>
                <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-blue-400">{Object.keys(parsedResult.sections).filter(k => parsedResult.sections[k as keyof typeof parsedResult.sections] > 0).length}</p>
                  <p className="text-xs text-slate-500">Sections</p>
                </div>
                <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-amber-400">{parsedResult.questions.filter(q => q.correctAnswer).length}</p>
                  <p className="text-xs text-slate-500">Answer Keys</p>
                </div>
                <div className="bg-purple-500/5 border border-purple-500/20 rounded-xl p-3 text-center">
                  <p className="text-2xl font-bold text-purple-400">{parsedResult.questions.filter(q => q.caseContent).length}</p>
                  <p className="text-xs text-slate-500">Case Studies</p>
                </div>
              </div>
            </div>

            {/* Warnings */}
            {parsedResult.warnings.length > 0 && (
              <div className="mb-4 space-y-2">
                {parsedResult.warnings.map((w, i) => (
                  <div key={i} className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-200/80">{w}</p>
                  </div>
                ))}
              </div>
            )}

            {parsedResult.errors.length > 0 && (
              <div className="mb-4 space-y-2">
                {parsedResult.errors.map((e, i) => (
                  <div key={i} className="bg-red-500/5 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-red-200/80">{e}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Preview Questions */}
            <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
              {parsedResult.questions.map((q, idx) => (
                <Card key={idx} className="bg-slate-900/50 border border-slate-800">
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-[10px]">
                        Section {q.section}
                      </Badge>
                      <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-400 border-0 text-[10px]">
                        {q.type}
                      </Badge>
                      <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-[10px]">
                        {q.points} marks
                      </Badge>
                      {q.correctAnswer && (
                        <Badge variant="secondary" className="bg-amber-500/10 text-amber-400 border-0 text-[10px]">
                          Key: {q.correctAnswer}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-slate-200 font-medium">Q{idx + 1}. {q.text}</p>
                    {q.options.length > 0 && (
                      <div className="mt-1.5 grid grid-cols-2 gap-1">
                        {q.options.map(opt => (
                          <p key={opt.label} className="text-xs text-slate-400">
                            <span className="font-medium text-slate-300">{opt.label}.</span> {opt.text}
                          </p>
                        ))}
                      </div>
                    )}
                    {q.caseContent && (
                      <p className="text-xs text-blue-400 mt-1">Has case study: {q.caseTitle || 'Case Study'}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="flex gap-3 mt-6">
              <Button variant="outline" onClick={() => setStep('paste')} className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800">
                Edit Text
              </Button>
              <Button onClick={handleImport} disabled={importing || parsedResult.questions.length === 0}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white">
                {importing ? 'Importing...' : `Import ${parsedResult.questions.length} Questions`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
