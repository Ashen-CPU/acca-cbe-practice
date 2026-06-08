#!/usr/bin/env python3
"""
ACCA CBE Digital Exam Practice Room — Blueprint Document Generator
Generates a comprehensive blueprint PDF based on ACCA CBE platform research.
"""

import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm, inch
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.colors import HexColor, white, black, Color
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepTogether, ListFlowable, ListItem, HRFlowable,
    Image
)
from reportlab.platypus.flowables import Flowable
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Circle, Polygon
from reportlab.graphics import renderPDF

# ── Palette ──
C_PRIMARY = HexColor('#304752')
C_SECONDARY = HexColor('#3d6b7e')
C_ACCENT = HexColor('#c0392b')
C_LIGHT = HexColor('#e8eff2')
C_BG = HexColor('#f5f6f7')
C_CARD = HexColor('#e9ecee')
C_MUTED = HexColor('#7f8c8d')
C_TEXT = HexColor('#1a2a30')
C_WHITE = HexColor('#ffffff')
C_BORDER = HexColor('#cdd5d8')

# ── Styles ──
styles = getSampleStyleSheet()

# Override Normal
styles['Normal'].fontSize = 10
styles['Normal'].leading = 14
styles['Normal'].textColor = C_TEXT
styles['Normal'].alignment = TA_JUSTIFY

# Custom styles
s_title = ParagraphStyle(
    'BlueTitle', parent=styles['Normal'],
    fontSize=22, leading=28, textColor=C_PRIMARY,
    fontName='Helvetica-Bold', spaceAfter=6
)
s_h1 = ParagraphStyle(
    'H1', parent=styles['Normal'],
    fontSize=16, leading=22, textColor=C_PRIMARY,
    fontName='Helvetica-Bold', spaceBefore=18, spaceAfter=8
)
s_h2 = ParagraphStyle(
    'H2', parent=styles['Normal'],
    fontSize=13, leading=18, textColor=C_SECONDARY,
    fontName='Helvetica-Bold', spaceBefore=14, spaceAfter=6
)
s_h3 = ParagraphStyle(
    'H3', parent=styles['Normal'],
    fontSize=11, leading=15, textColor=C_PRIMARY,
    fontName='Helvetica-Bold', spaceBefore=10, spaceAfter=4
)
s_body = ParagraphStyle(
    'Body', parent=styles['Normal'],
    fontSize=10, leading=14.5, textColor=C_TEXT,
    alignment=TA_JUSTIFY, spaceAfter=6
)
s_body_indent = ParagraphStyle(
    'BodyIndent', parent=s_body,
    leftIndent=18, spaceAfter=4
)
s_bullet = ParagraphStyle(
    'Bullet', parent=s_body,
    leftIndent=24, firstLineIndent=-12, spaceAfter=3
)
s_bullet2 = ParagraphStyle(
    'Bullet2', parent=s_body,
    leftIndent=36, firstLineIndent=-12, spaceAfter=2, fontSize=9.5
)
s_table_header = ParagraphStyle(
    'TableHeader', parent=styles['Normal'],
    fontSize=9, leading=12, textColor=C_WHITE,
    fontName='Helvetica-Bold', alignment=TA_CENTER
)
s_table_cell = ParagraphStyle(
    'TableCell', parent=styles['Normal'],
    fontSize=9, leading=12, textColor=C_TEXT,
    alignment=TA_LEFT
)
s_table_cell_c = ParagraphStyle(
    'TableCellC', parent=s_table_cell,
    alignment=TA_CENTER
)
s_caption = ParagraphStyle(
    'Caption', parent=styles['Normal'],
    fontSize=8.5, leading=11, textColor=C_MUTED,
    alignment=TA_CENTER, spaceBefore=4, spaceAfter=8
)
s_note = ParagraphStyle(
    'Note', parent=styles['Normal'],
    fontSize=9, leading=13, textColor=C_SECONDARY,
    leftIndent=12, borderPadding=6,
    fontName='Helvetica-Oblique', spaceAfter=8
)
s_label = ParagraphStyle(
    'Label', parent=styles['Normal'],
    fontSize=8, leading=10, textColor=C_MUTED,
    fontName='Helvetica-Bold', alignment=TA_CENTER
)

# ── Helper functions ──
def h1(text):
    return Paragraph(text, s_h1)

def h2(text):
    return Paragraph(text, s_h2)

def h3(text):
    return Paragraph(text, s_h3)

def body(text):
    return Paragraph(text, s_body)

def bullet(text, level=1):
    if level == 1:
        return Paragraph(f"\u2022 {text}", s_bullet)
    return Paragraph(f"\u2013 {text}", s_bullet2)

def note(text):
    return Paragraph(f"<i>Note: {text}</i>", s_note)

def hr():
    return HRFlowable(width="100%", thickness=0.5, color=C_BORDER, spaceBefore=6, spaceAfter=6)

def make_table(headers, rows, col_widths=None):
    """Create a styled table."""
    header_row = [Paragraph(h, s_table_header) for h in headers]
    data = [header_row]
    for row in rows:
        data.append([Paragraph(str(c), s_table_cell) for c in row])
    
    if col_widths is None:
        col_widths = [160/len(headers)] * len(headers)
    
    t = Table(data, colWidths=col_widths)
    style = TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), C_PRIMARY),
        ('TEXTCOLOR', (0, 0), (-1, 0), C_WHITE),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('BACKGROUND', (0, 1), (-1, -1), C_WHITE),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [C_WHITE, HexColor('#f4f7f8')]),
        ('GRID', (0, 0), (-1, -1), 0.4, C_BORDER),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ])
    t.setStyle(style)
    return t


class WireframeBox(Flowable):
    """Draw a simple wireframe box with label."""
    def __init__(self, width, height, label='', color=C_PRIMARY, fill=None, fontsize=8):
        Flowable.__init__(self)
        self.width = width
        self.height = height
        self.label = label
        self.color = color
        self.fill = fill
        self.fontsize = fontsize

    def draw(self):
        c = self.canv
        if self.fill:
            c.setFillColor(self.fill)
            c.rect(0, 0, self.width, self.height, fill=1, stroke=0)
        c.setStrokeColor(self.color)
        c.setLineWidth(0.8)
        c.rect(0, 0, self.width, self.height, fill=0, stroke=1)
        if self.label:
            c.setFillColor(self.color)
            c.setFont('Helvetica', self.fontsize)
            c.drawCentredString(self.width/2, self.height/2 - self.fontsize/3, self.label)


# ── Build document ──
output_path = '/home/z/my-project/download/ACCA_CBE_Blueprint.pdf'

doc = SimpleDocTemplate(
    output_path,
    pagesize=A4,
    leftMargin=20*mm, rightMargin=20*mm,
    topMargin=20*mm, bottomMargin=18*mm,
    title='ACCA CBE Digital Exam Practice Room - Blueprint',
    author='Z.ai',
    subject='Comprehensive blueprint for building an ACCA CBE-style exam practice platform'
)

story = []
W = A4[0] - 40*mm  # usable width

# ═══════════════════════════════════════════════════════════════
# COVER PAGE
# ═══════════════════════════════════════════════════════════════
story.append(Spacer(1, 40*mm))

# Decorative line
story.append(HRFlowable(width="60%", thickness=3, color=C_PRIMARY, spaceBefore=0, spaceAfter=10))

story.append(Paragraph("ACCA CBE", ParagraphStyle('CoverBig', parent=s_title,
    fontSize=36, leading=42, alignment=TA_CENTER, textColor=C_PRIMARY)))
story.append(Paragraph("Digital Exam Practice Room", ParagraphStyle('CoverSub', parent=s_title,
    fontSize=24, leading=30, alignment=TA_CENTER, textColor=C_SECONDARY)))
story.append(Spacer(1, 8*mm))
story.append(HRFlowable(width="40%", thickness=1.5, color=C_ACCENT, spaceBefore=0, spaceAfter=10))
story.append(Spacer(1, 6*mm))
story.append(Paragraph("RESEARCH & BLUEPRINT DOCUMENT", ParagraphStyle('CoverLabel', parent=s_body,
    fontSize=12, leading=16, alignment=TA_CENTER, textColor=C_MUTED, fontName='Helvetica-Bold')))
story.append(Spacer(1, 20*mm))

# Summary box
summary_text = (
    "This document presents a comprehensive blueprint for rebuilding the digital exam practice room "
    "to faithfully replicate the ACCA Computer-Based Examination (CBE) platform. It is based on "
    "thorough research of the official ACCA CBE interface, question types, navigation patterns, "
    "workspace tools, and exam-day workflow. Every component, layout, and interaction has been "
    "designed to mirror the real ACCA CBE experience as closely as possible."
)
summary_style = ParagraphStyle('Summary', parent=s_body, fontSize=10.5, leading=15,
    alignment=TA_JUSTIFY, textColor=C_TEXT, leftIndent=20, rightIndent=20)
story.append(Paragraph(summary_text, summary_style))

story.append(Spacer(1, 30*mm))
story.append(Paragraph("Prepared by Z.ai  |  June 2026", ParagraphStyle('CoverDate', parent=s_body,
    fontSize=9, alignment=TA_CENTER, textColor=C_MUTED)))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# TABLE OF CONTENTS
# ═══════════════════════════════════════════════════════════════
story.append(Paragraph("Table of Contents", s_title))
story.append(Spacer(1, 4*mm))

toc_items = [
    ("1", "Research Findings: The Real ACCA CBE Platform"),
    ("  1.1", "Exam Structure by Level"),
    ("  1.2", "Question Types"),
    ("  1.3", "Platform Interface Layout"),
    ("  1.4", "Navigation & Controls"),
    ("  1.5", "Workspace Tools"),
    ("  1.6", "Exam-Day Workflow"),
    ("2", "Blueprint: Our CBE Practice Room"),
    ("  2.1", "Application Architecture"),
    ("  2.2", "Screen-by-Screen Design"),
    ("  2.3", "Exam Engine: OT Question Types"),
    ("  2.4", "Exam Engine: Constructed Response Workspace"),
    ("  2.5", "Tools: Calculator, Scratchpad, Spreadsheet, Word Processor"),
    ("  2.6", "Navigator & Flagging System"),
    ("  2.7", "Timer & Alert System"),
    ("  2.8", "Review & Submit Flow"),
    ("  2.9", "Exam History & Analytics"),
    ("  2.10", "Data Model (Prisma Schema)"),
    ("3", "Implementation Plan"),
    ("  3.1", "Phase 1: Core Exam Engine"),
    ("  3.2", "Phase 2: Workspace Tools"),
    ("  3.3", "Phase 3: Analytics & Polish"),
]

for num, title in toc_items:
    indent = 0 if not num.startswith(' ') else 14
    bold = 'Helvetica-Bold' if not num.startswith(' ') else 'Helvetica'
    style_toc = ParagraphStyle('TOC', parent=s_body, fontSize=10, leading=16,
        leftIndent=indent, fontName=bold, textColor=C_PRIMARY if not num.startswith(' ') else C_SECONDARY)
    story.append(Paragraph(f"{num.strip()}&nbsp;&nbsp;&nbsp;{title}", style_toc))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# SECTION 1: RESEARCH FINDINGS
# ═══════════════════════════════════════════════════════════════
story.append(h1("1. Research Findings: The Real ACCA CBE Platform"))
story.append(body(
    "The ACCA Computer-Based Examination (CBE) platform is the official digital examination system "
    "used globally for all ACCA qualifications. The platform has evolved significantly since its "
    "introduction, with the 2025 update bringing refreshed Excel and Word interfaces that more "
    "closely resemble actual Microsoft Office applications. This section documents the key findings "
    "from thorough research of the official ACCA CBE Practice Platform, official ACCA guidance documents, "
    "and extensive student feedback from Reddit, YouTube tutorials, and ACCA learning providers."
))

# 1.1 Exam Structure
story.append(h2("1.1 Exam Structure by Level"))
story.append(body(
    "ACCA exams are organized into three qualification levels, each with distinct exam formats, durations, "
    "and question types. Understanding this hierarchy is fundamental to building a practice platform that "
    "serves students across all levels. The table below summarizes the exam structure for each level, "
    "including paper codes, durations, and the types of questions students encounter."
))

exam_data = [
    ["Applied Knowledge", "BT, MA, FA", "2 hours", "On-demand", "Objective tests only"],
    ["Applied Skills", "LW, PM, TX, FR, AA, FM", "3 hours", "Session-based", "OT + OT Case + CR"],
    ["Strategic Professional\n(Core)", "SBL, SBR", "3hr 15min - 4hr", "Session-based", "Constructed response"],
    ["Strategic Professional\n(Options)", "AFM, APM, ATX, AAA", "3hr 15min", "Session-based", "OT + CR mixed"],
]
story.append(make_table(
    ["Level", "Papers", "Duration", "Availability", "Question Format"],
    exam_data,
    col_widths=[70, 90, 65, 65, 100]
))
story.append(Paragraph("Table 1: ACCA Exam Structure by Level", s_caption))

story.append(body(
    "A critical distinction exists between Applied Skills and Strategic Professional exams. Applied Skills "
    "exams feature a three-section format (Section A: OT questions, Section B: OT Case questions, "
    "Section C: Constructed Response questions), while Strategic Professional exams are predominantly "
    "constructed response with scenario-based questions requiring extended written answers. Our practice "
    "platform must support both formats seamlessly."
))

# 1.2 Question Types
story.append(h2("1.2 Question Types"))
story.append(body(
    "The ACCA CBE platform employs three distinct question categories, each with its own interaction "
    "pattern and marking method. These question types are the building blocks of every exam, and the "
    "practice platform must replicate each one faithfully."
))

story.append(h3("Objective Test (OT) Questions"))
story.append(body(
    "OT questions are auto-marked and worth 2 marks each. They are all-or-nothing: either all parts "
    "are correct (2 marks) or any part incorrect (0 marks). The ACCA CBE platform includes several "
    "OT sub-types that the practice room must implement:"
))

ot_types = [
    ["Multiple Choice", "Select one correct answer from given options", "4 options, single selection"],
    ["Multiple Response", "Select two or more correct answers", "5-6 options, multi-selection"],
    ["Fill in the Blank", "Type a numerical or text answer", "Numeric or short text input"],
    ["Drag and Drop", "Drag answers and drop them into target zones", "Match items to positions"],
    ["Dropdown List", "Select an answer from a dropdown menu", "One or more dropdowns per question"],
    ["Hotspot", "Click on a specific point on an image", "Cursor shows 'X' marker"],
    ["Hot Area", "Select one or more areas on an image", "Clickable regions on diagram"],
]
story.append(make_table(
    ["OT Sub-type", "Description", "Interaction Detail"],
    ot_types,
    col_widths=[80, 190, 130]
))
story.append(Paragraph("Table 2: Objective Test Question Sub-types", s_caption))

story.append(h3("OT Case Questions"))
story.append(body(
    "OT Case questions present a detailed business scenario followed by a group of five OT questions, "
    "each worth 2 marks (10 marks total per case). The questions can use any combination of OT sub-types "
    "listed above. Unlike regular OT questions, the marks for each OT Case question are independent of "
    "each other, meaning that getting the first question wrong does not affect the marks available for "
    "subsequent questions in the same case. This independence is important for the marking engine."
))

story.append(h3("Constructed Response (CR) Questions"))
story.append(body(
    "Constructed Response questions require students to write their own answers using the built-in "
    "word processor or spreadsheet tools. These are similar to traditional paper-based exam answers "
    "in that students provide unique responses including their workings, calculations, and written "
    "analysis. CR questions are marked by an expert examining team, not auto-marked. In the practice "
    "platform, we will implement self-marking against model answers with marking guidance, and also "
    "provide the option for tutor review where applicable. Each CR question is typically worth 20-25 marks."
))

story.append(body(
    "For CR questions, the ACCA CBE platform presents a split-screen workspace: the question scenario "
    "appears on the left side, and the response area (word processor or spreadsheet, depending on the "
    "question requirements) appears on the right. The split ratio is set to approximately 45% question "
    "area and 55% response area by default, but students can drag the splitter bar to adjust this ratio."
))

# 1.3 Platform Interface Layout
story.append(h2("1.3 Platform Interface Layout"))
story.append(body(
    "The ACCA CBE platform has a distinctive interface layout that has been refined over multiple "
    "iterations. The 2025 update introduced refreshed spreadsheet and word processor interfaces that "
    "more closely resemble actual Microsoft Excel and Word applications. The overall layout remains "
    "consistent with the established three-zone structure described below."
))

story.append(h3("Three-Zone Layout"))
story.append(body(
    "The ACCA CBE platform organizes the screen into three main zones, each serving a distinct purpose. "
    "This layout is consistent across all exam types, though the relative proportions change depending "
    "on whether the student is answering OT questions (full-width question area) or CR questions "
    "(split-screen with question and response areas side by side)."
))

# Wireframe for OT question layout
story.append(Spacer(1, 4*mm))

wf_data_ot = [
    [Paragraph("<b>TOP BAR</b>: Candidate Name | Timer (hh:mm:ss) | Question X of Y | Section", s_label)],
]
wf_ot = Table(wf_data_ot, colWidths=[W])
wf_ot.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,-1), C_PRIMARY),
    ('TEXTCOLOR', (0,0), (-1,-1), C_WHITE),
    ('ALIGN', (0,0), (-1,-1), 'CENTER'),
    ('TOPPADDING', (0,0), (-1,-1), 6),
    ('BOTTOMPADDING', (0,0), (-1,-1), 6),
]))
story.append(wf_ot)

# Middle section for OT
wf_mid_ot = [
    [Paragraph("<b>QUESTION AREA (Full Width)</b><br/><br/>Section indicator, question text, scenario text, "
               "response options (MC/dropdown/fill-in/drag-drop/hotspot)", s_label)],
]
wf_mid_t = Table(wf_mid_ot, colWidths=[W])
wf_mid_t.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,-1), C_LIGHT),
    ('BOX', (0,0), (-1,-1), 0.8, C_PRIMARY),
    ('TOPPADDING', (0,0), (-1,-1), 14),
    ('BOTTOMPADDING', (0,0), (-1,-1), 14),
]))
story.append(wf_mid_t)

# Bottom bar for OT
wf_bot = [
    [Paragraph("<b>BOTTOM BAR</b>: Tools (Calculator | Scratchpad | Help) | Flag for Review | Previous | Next | Navigator", s_label)],
]
wf_bot_t = Table(wf_bot, colWidths=[W])
wf_bot_t.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,-1), C_CARD),
    ('BOX', (0,0), (-1,-1), 0.8, C_PRIMARY),
    ('TOPPADDING', (0,0), (-1,-1), 6),
    ('BOTTOMPADDING', (0,0), (-1,-1), 6),
]))
story.append(wf_bot_t)
story.append(Paragraph("Figure 1: OT Question Layout (Full-Width Question Area)", s_caption))

# Wireframe for CR question layout
story.append(Spacer(1, 6*mm))

wf_data_cr_top = [
    [Paragraph("<b>TOP BAR</b>: Candidate Name | Timer (hh:mm:ss) | Question X of Y | Section", s_label)],
]
wf_cr_top = Table(wf_data_cr_top, colWidths=[W])
wf_cr_top.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,-1), C_PRIMARY),
    ('TEXTCOLOR', (0,0), (-1,-1), C_WHITE),
    ('ALIGN', (0,0), (-1,-1), 'CENTER'),
    ('TOPPADDING', (0,0), (-1,-1), 6),
    ('BOTTOMPADDING', (0,0), (-1,-1), 6),
]))
story.append(wf_cr_top)

# Split screen for CR
wf_cr_mid = [
    [
        Paragraph("<b>QUESTION AREA (45%)</b><br/><br/>Scenario text, exhibits, requirements. "
                  "Highlight/strikethrough available.", s_label),
        Paragraph("<b>RESPONSE AREA (55%)</b><br/><br/>Tab: Word Processor | Tab: Spreadsheet<br/>"
                  "Formatting toolbar at top", s_label),
    ]
]
wf_cr_mid_t = Table(wf_cr_mid, colWidths=[W*0.45, W*0.55])
wf_cr_mid_t.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (0,0), C_LIGHT),
    ('BACKGROUND', (1,0), (1,0), HexColor('#fff8f0')),
    ('BOX', (0,0), (-1,-1), 0.8, C_PRIMARY),
    ('LINEAFTER', (0,0), (0,-1), 1.5, C_ACCENT),  # splitter bar
    ('TOPPADDING', (0,0), (-1,-1), 14),
    ('BOTTOMPADDING', (0,0), (-1,-1), 14),
]))
story.append(wf_cr_mid_t)

# Bottom bar for CR
wf_cr_bot = [
    [Paragraph("<b>BOTTOM BAR</b>: Tools (Calculator | Scratchpad | Help) | Flag for Review | Previous | Next | Navigator", s_label)],
]
wf_cr_bot_t = Table(wf_cr_bot, colWidths=[W])
wf_cr_bot_t.setStyle(TableStyle([
    ('BACKGROUND', (0,0), (-1,-1), C_CARD),
    ('BOX', (0,0), (-1,-1), 0.8, C_PRIMARY),
    ('TOPPADDING', (0,0), (-1,-1), 6),
    ('BOTTOMPADDING', (0,0), (-1,-1), 6),
]))
story.append(wf_cr_bot_t)
story.append(Paragraph("Figure 2: CR Question Layout (Split-Screen with Draggable Splitter Bar)", s_caption))

story.append(body(
    "The splitter bar between the question area and response area is draggable, allowing students to "
    "allocate more screen space to whichever side they need. The default split is set to 45% question "
    "and 55% response, matching the ACCA live exam configuration. The splitter bar itself is visually "
    "distinct (typically a slightly thicker vertical line with a grab handle) so students can easily "
    "identify and drag it."
))

# 1.4 Navigation
story.append(h2("1.4 Navigation & Controls"))
story.append(body(
    "The ACCA CBE platform provides multiple navigation mechanisms to help students move through the "
    "exam efficiently. These controls are always accessible and never obscure the question content, "
    "ensuring students can focus on answering questions while maintaining awareness of their progress."
))

nav_data = [
    ["Next / Previous", "Bottom bar", "Move sequentially between questions"],
    ["Navigator Button", "Bottom bar", "Opens overlay showing all questions with status"],
    ["Flag for Review", "Bottom bar", "Flags current question for later review"],
    ["Section Tabs", "Top bar", "Jump between exam sections (A, B, C)"],
    ["Scroll Alert", "Question area", "Prevents advancing without reading full question"],
]
story.append(make_table(
    ["Control", "Location", "Function"],
    nav_data,
    col_widths=[90, 70, 240]
))
story.append(Paragraph("Table 3: Navigation Controls", s_caption))

story.append(h3("Navigator Overlay"))
story.append(body(
    "The Navigator is a critical feature that provides a bird's-eye view of the entire exam. When opened, "
    "it displays a grid or list of all questions, each showing its current status through color coding "
    "or icons. The navigator supports filtering by status (flagged, complete, incomplete, unseen), which "
    "allows students to quickly find questions they need to revisit. Clicking on any question in the "
    "navigator jumps directly to that question. This is particularly valuable in the final 15 minutes "
    "when students need to review flagged or incomplete questions."
))

# 1.5 Workspace Tools
story.append(h2("1.5 Workspace Tools"))
story.append(body(
    "The ACCA CBE platform includes several built-in tools that students can access at any time during "
    "the exam. These tools are essential for both OT and CR questions, and the practice platform must "
    "replicate them accurately to prepare students for the real exam experience."
))

story.append(h3("Calculator"))
story.append(body(
    "The on-screen calculator is available throughout the exam. Students can choose between a standard "
    "calculator (basic arithmetic) and a scientific calculator (trigonometric, logarithmic, and "
    "statistical functions). The calculator appears as a floating window that can be moved around "
    "the screen. Students are also permitted to bring their own physical calculators to the exam "
    "centre, provided they meet ACCA's permitted calculator policy (no programmable or text-storing "
    "calculators allowed). The on-screen calculator must be easy to access via a toolbar button "
    "and should not obscure the question being answered."
))

story.append(h3("Scratchpad"))
story.append(body(
    "The scratchpad is a freeform text area for rough workings and notes. It is available throughout "
    "the exam and persists across all questions, meaning notes made on one question are still accessible "
    "when moving to another question. Importantly, the scratchpad content is NOT visible to the examining "
    "team and carries no marks. In the practice platform, the scratchpad should also be available in "
    "practice mode for the same reason: to let students develop the habit of using it for rough "
    "calculations and note-taking just as they would in the real exam."
))

story.append(h3("Spreadsheet"))
story.append(body(
    "The spreadsheet tool is one of the most important tools in the CBE platform, especially for "
    "Applied Skills and Strategic Professional papers. The 2025 update refreshed the spreadsheet "
    "interface to more closely resemble Microsoft Excel, with a formula bar, cell references, and "
    "common financial functions. Available functions include SUM, ROUND, IF, NPV, IRR, PV, MIRR, "
    "MAX, MIN, and others. The spreadsheet does not support inserting or deleting rows (a known "
    "limitation that students must plan around by leaving extra blank rows). Cell formatting options "
    "include number formatting (currency, percentage, decimal places) and basic text formatting."
))

story.append(body(
    "Key spreadsheet features that must be implemented: cell references (A1, B5), basic formulas "
    "(=A1+B1), functions (=SUM, =IF, =NPV, =IRR), copy/paste cells, drag to fill, and the ability "
    "to label rows and columns clearly. The ACCA recommends labeling all calculations clearly and "
    "showing workings step by step, as method marks are awarded even if the final answer is incorrect."
))

story.append(h3("Word Processor"))
story.append(body(
    "The word processor tool is used for written constructed response answers. It supports basic "
    "formatting including bold, underline, italic, bullet points, numbered lists, and headings. "
    "The 2025 update also refreshed this interface to resemble Microsoft Word more closely. For "
    "Strategic Professional exams (especially SBL), the word processor is the primary response tool, "
    "and students are expected to structure their answers with clear headings, bullet points, and "
    "professional formatting to earn professional marks. A critical feature is the ability to "
    "copy text from the question scenario and paste it into the response area, saving time on "
    "re-typing names, figures, and key phrases."
))

story.append(h3("Highlight & Strikethrough"))
story.append(body(
    "Students can highlight text within the question scenario (typically in yellow) or strikethrough "
    "text they have already dealt with. These annotations persist as the student scrolls through the "
    "scenario, ensuring important information remains visible. This is particularly useful for long "
    "scenarios where key data is scattered across multiple paragraphs. The highlight and strikethrough "
    "tools are accessed by selecting text and choosing the appropriate action from a context menu or "
    "toolbar button."
))

# 1.6 Exam-Day Workflow
story.append(h2("1.6 Exam-Day Workflow"))
story.append(body(
    "Understanding the exam-day workflow is essential for replicating the real experience. The following "
    "sequence describes the typical student journey through an ACCA CBE exam, from login to submission."
))

workflow = [
    ["1. Login", "Student enters credentials, verifies identity, reads exam instructions"],
    ["2. Introduction Screens", "4 pages of instructions covering navigation, tools, and rules"],
    ["3. Exam Start", "Timer begins, first question displayed"],
    ["4. Answer Questions", "Navigate through sections, use tools, flag for review"],
    ["5. Navigator Check", "Periodic checks of navigator to track progress and find flagged questions"],
    ["6. 15-Minute Alert", "Warning popup: 15 minutes remaining"],
    ["7. Review Phase", "Return to flagged/incomplete questions, verify all answered"],
    ["8. Final Review Screen", "Summary of all question statuses before submission"],
    ["9. Submit", "Confirm submission, exam ends"],
    ["10. Results", "Provisional OT results immediate; CR results after marking session"],
]
story.append(make_table(
    ["Step", "Description"],
    workflow,
    col_widths=[80, 320]
))
story.append(Paragraph("Table 4: Exam-Day Workflow", s_caption))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# SECTION 2: BLUEPRINT
# ═══════════════════════════════════════════════════════════════
story.append(h1("2. Blueprint: Our CBE Practice Room"))
story.append(body(
    "This section presents the detailed blueprint for rebuilding the digital exam practice room "
    "to faithfully replicate the ACCA CBE platform. Every design decision is driven by the research "
    "findings in Section 1, ensuring that students who practice on our platform will be fully "
    "prepared for the real exam experience. The blueprint covers application architecture, "
    "screen-by-screen design, the exam engine, workspace tools, navigation, and data model."
))

# 2.1 Application Architecture
story.append(h2("2.1 Application Architecture"))
story.append(body(
    "The application will be built as a single-page Next.js application with Prisma ORM (SQLite) "
    "for persistence and Zustand for client-side state management. The architecture follows a "
    "view-routing pattern where the main page component renders different views based on Zustand "
    "state, rather than using Next.js router navigation. This approach provides smooth transitions "
    "between views and avoids page reloads during exam sessions."
))

arch_data = [
    ["Frontend", "Next.js 16 App Router + React 19 + TailwindCSS 4"],
    ["State Management", "Zustand with persist middleware (auto-save exam state)"],
    ["Database", "Prisma ORM + SQLite (better-sqlite3)"],
    ["API Layer", "Next.js API Routes (CRUD for subjects, questions, attempts)"],
    ["View Routing", "Zustand-driven view state (no Next.js router navigation during exam)"],
    ["Authentication", "Simple username-based login (no real auth required for practice)"],
    ["Theme", "Light mode (matching ACCA CBE platform), optional dark mode for study"],
]
story.append(make_table(
    ["Layer", "Technology"],
    arch_data,
    col_widths=[100, 300]
))
story.append(Paragraph("Table 5: Application Technology Stack", s_caption))

story.append(body(
    "The view routing system uses a Zustand store field (e.g., 'currentView') to determine which "
    "component renders in the main content area. Views include: Dashboard, SubjectDetail, ExamSetup, "
    "ExamSession (the core CBE interface), ExamReview, ExamHistory, and Settings. During an active "
    "exam session, the view is locked to ExamSession to prevent accidental navigation away from the exam."
))

# 2.2 Screen-by-Screen Design
story.append(h2("2.2 Screen-by-Screen Design"))

story.append(h3("Screen 1: Login"))
story.append(body(
    "A minimal login screen with ACCA-inspired branding. The student enters their name (used to "
    "personalize the exam interface, just like the real CBE platform shows the candidate name in "
    "the top bar). No password is required for the practice platform. The login screen should display "
    "the ACCA-style colour scheme (navy/grey header) and include a 'Remember me' option. A brief "
    "welcome message explains the platform's purpose: to simulate the real ACCA CBE experience."
))

story.append(h3("Screen 2: Dashboard"))
story.append(body(
    "The dashboard serves as the student's home base, displaying their enrolled subjects with progress "
    "statistics, recent exam attempts, and quick-start buttons for practice sessions. The layout should "
    "feature a clean card-based design with each subject shown as a card displaying: subject name, "
    "number of workspaces/exams available, overall progress percentage, and last attempt score. "
    "A sidebar or top navigation provides access to Exam History, Settings, and a 'Quick Practice' "
    "button that starts a random mixed-question session. The dashboard also includes an 'Add Subject' "
    "button for custom subjects."
))

story.append(h3("Screen 3: Subject Detail"))
story.append(body(
    "When a student selects a subject, they see a detailed view with: chapter/workspace list, "
    "progress per chapter, available exam types (OT Practice, Case Practice, Full Mock Exam), "
    "and recent scores. Each workspace shows the number of questions, time limit, and the student's "
    "best score. Students can create custom workspaces or start a pre-built mock exam. The 'Start "
    "Exam' button is prominently displayed and leads to the Exam Setup screen."
))

story.append(h3("Screen 4: Exam Setup"))
story.append(body(
    "Before starting an exam, students configure their session: select workspace/chapter, choose "
    "exam mode (Timed Exam, Practice Mode with instant feedback, or Untimed Study), and review "
    "the exam summary (number of questions, time limit, sections). A 'Start Exam' button launches "
    "the Exam Session. This screen mirrors the ACCA exam introduction screens that students see "
    "before the real exam begins."
))

story.append(h3("Screen 5: Exam Session (Core CBE Interface)"))
story.append(body(
    "This is the heart of the application. The Exam Session screen faithfully replicates the ACCA "
    "CBE platform layout with three zones: Top Bar, Main Content Area, and Bottom Bar. The layout "
    "adapts based on question type: OT questions use full-width question area, while CR questions "
    "use split-screen with question on the left and response tools on the right. All navigation, "
    "tools, and exam controls are accessible from this screen. This is described in detail in "
    "subsequent sections."
))

story.append(h3("Screen 6: Exam Review"))
story.append(body(
    "After completing an exam, students see a comprehensive review screen showing: overall score, "
    "section breakdown, per-question analysis (their answer vs correct answer for OT, model answer "
    "for CR), time spent per question, and flagged questions. Students can review each question in "
    "detail, see explanations, and compare their CR response with the model answer. This screen "
    "also provides a 'Retake Exam' button and 'Back to Dashboard' navigation."
))

story.append(h3("Screen 7: Exam History"))
story.append(body(
    "The Exam History screen displays all past exam attempts in a chronological list or table format. "
    "Each entry shows: date, subject, workspace, score, time taken, and pass/fail status. Students "
    "can filter by subject, date range, or pass/fail. Clicking on an entry opens the detailed Exam "
    "Review for that attempt. A 'Retake' button allows students to retry the same exam with the "
    "same questions or a fresh set from the same workspace."
))

# 2.3 Exam Engine: OT Question Types
story.append(h2("2.3 Exam Engine: OT Question Types"))
story.append(body(
    "The exam engine must support all seven OT question sub-types identified in the research. Each "
    "sub-type requires a distinct rendering component and a corresponding marking logic. The following "
    "table specifies the implementation approach for each sub-type."
))

ot_impl = [
    ["Multiple Choice", "Radio button group with 4 options", "Exact match"],
    ["Multiple Response", "Checkbox group with 5-6 options", "All correct, no incorrect"],
    ["Fill in the Blank", "Text/number input field(s)", "Exact match or tolerance range"],
    ["Drag and Drop", "Draggable items + drop zone targets", "Position match"],
    ["Dropdown List", "Select elements in-line with text", "Selection match"],
    ["Hotspot", "Image with clickable coordinates", "Coordinate within target area"],
    ["Hot Area", "Image with clickable rectangular regions", "Region match"],
]
story.append(make_table(
    ["OT Sub-type", "UI Component", "Marking Logic"],
    ot_impl,
    col_widths=[90, 180, 130]
))
story.append(Paragraph("Table 6: OT Question Implementation", s_caption))

story.append(body(
    "For the initial build, we will prioritize the four most common OT sub-types (Multiple Choice, "
    "Multiple Response, Fill in the Blank, and Dropdown List) as they appear in every Applied Skills "
    "exam. Drag and Drop, Hotspot, and Hot Area will be implemented in Phase 2 as they require "
    "more complex interaction handling. All OT questions are auto-marked and provide instant feedback "
    "in Practice Mode, but only show the final score in Timed Exam mode (matching the real exam behavior)."
))

# 2.4 CR Workspace
story.append(h2("2.4 Exam Engine: Constructed Response Workspace"))
story.append(body(
    "The Constructed Response workspace is the most complex component of the CBE platform. It must "
    "replicate the split-screen layout with a question area on the left and a response area on the "
    "right, separated by a draggable splitter bar. The response area provides two tools: a Word "
    "Processor and a Spreadsheet, accessible via tabs. The student can switch between these tools "
    "at any time, and both retain their content independently."
))

story.append(h3("Question Area (Left Panel, ~45%)"))
story.append(body(
    "The question area displays the scenario text, exhibits (tables, charts, or supplementary data), "
    "and the question requirements. Key features include: scrollable content with scroll alert "
    "(must scroll to bottom before advancing), text selection for highlight/strikethrough, and "
    "exhibit tabs or popups for supplementary data. The question number and section are displayed "
    "at the top of the question area. For long scenarios, the text should be presented in a "
    "readable font with appropriate line spacing and paragraph breaks."
))

story.append(h3("Response Area (Right Panel, ~55%)"))
story.append(body(
    "The response area contains two tool tabs: Word Processor and Spreadsheet. The active tool "
    "is displayed full-height within the response area. A formatting toolbar appears above the "
    "active tool, providing relevant formatting options. Students can switch between Word Processor "
    "and Spreadsheet tabs at any time; both tools retain their content independently. The response "
    "area also supports copy/paste from the question area (Ctrl+C, Ctrl+V), which is a critical "
    "feature in the real CBE platform."
))

# 2.5 Tools
story.append(h2("2.5 Tools: Calculator, Scratchpad, Spreadsheet, Word Processor"))

story.append(h3("Calculator"))
story.append(body(
    "The calculator appears as a floating, draggable overlay window that can be positioned anywhere "
    "on the screen. It offers two modes: Standard (basic arithmetic: +, -, x, /, %, sqrt, memory) "
    "and Scientific (trig functions, log/ln, power, factorial). The calculator has a display area "
    "showing the current input and result, and a button grid matching the layout of a typical "
    "scientific calculator. Mode switching is done via a toggle button on the calculator itself. "
    "The calculator should NOT block interaction with the exam content underneath when it is open."
))

story.append(h3("Scratchpad"))
story.append(body(
    "The scratchpad appears as a floating, resizable overlay window. It provides a plain text area "
    "for rough workings and notes. Content persists across questions during an exam session. The "
    "scratchpad includes basic features: type text, select and delete text, and clear all. It does "
    "not support formatting (no bold, underline, etc.) as it is intended for quick rough notes only. "
    "A 'Clear' button allows students to erase the entire scratchpad content with a confirmation dialog."
))

story.append(h3("Spreadsheet"))
story.append(body(
    "The spreadsheet is the most feature-rich tool and must closely replicate the ACCA CBE spreadsheet "
    "experience. Key specifications:"
))

spreadsheet_specs = [
    ["Grid Size", "30 rows x 15 columns (expandable)"],
    ["Column Headers", "A, B, C, ... O"],
    ["Row Headers", "1, 2, 3, ... 30"],
    ["Formula Bar", "Shows/edits formula for selected cell (e.g., =SUM(A1:A10))"],
    ["Cell References", "Standard A1 notation"],
    ["Functions", "SUM, AVERAGE, ROUND, IF, NPV, IRR, PV, MIRR, MAX, MIN, COUNT"],
    ["Formatting", "Number format (currency, %, decimal places), bold, underline"],
    ["Navigation", "Arrow keys, Tab (next cell), Enter (move down)"],
    ["Edit Actions", "Cut, Copy, Paste, Undo, Redo"],
    ["Known Limitations", "Cannot insert/delete rows (leave blank rows instead)"],
]
story.append(make_table(
    ["Feature", "Specification"],
    spreadsheet_specs,
    col_widths=[100, 300]
))
story.append(Paragraph("Table 7: Spreadsheet Specifications", s_caption))

story.append(h3("Word Processor"))
story.append(body(
    "The word processor must support basic rich text formatting for constructed response answers. "
    "Key specifications include: bold, underline, and italic formatting via toolbar buttons and "
    "keyboard shortcuts (Ctrl+B, Ctrl+U, Ctrl+I); bullet points and numbered lists; heading levels "
    "(H1, H2, H3) for structuring long answers; and copy/paste functionality from the question "
    "scenario area. The formatting toolbar is always visible above the editing area. The word "
    "processor should auto-save content as the student types, preventing data loss if the browser "
    "refreshes or crashes."
))

wp_specs = [
    ["Formatting", "Bold, Underline, Italic, Headings (H1-H3), Bullet Lists, Numbered Lists"],
    ["Shortcuts", "Ctrl+B (bold), Ctrl+U (underline), Ctrl+I (italic), Ctrl+Z (undo)"],
    ["Copy/Paste", "Ctrl+C, Ctrl+V from question area; Ctrl+X for cut"],
    ["Auto-Save", "Content saved to Zustand store on every keystroke (debounced)"],
    ["Word Count", "Display word count in bottom-right corner of response area"],
]
story.append(make_table(
    ["Feature", "Specification"],
    wp_specs,
    col_widths=[100, 300]
))
story.append(Paragraph("Table 8: Word Processor Specifications", s_caption))

# 2.6 Navigator & Flagging
story.append(h2("2.6 Navigator & Flagging System"))
story.append(body(
    "The Navigator is a modal overlay that displays all questions in the current exam in a grid layout. "
    "Each question is represented as a tile showing: question number, section, and status icon. The "
    "status icons use the following colour coding to match the ACCA CBE platform conventions: "
    "grey/empty for unseen questions, green for completed questions, yellow/orange for flagged "
    "questions, and a combination for flagged-and-completed questions. Clicking a question tile "
    "navigates directly to that question and closes the navigator overlay."
))

story.append(body(
    "The flagging system allows students to mark any question for review. The 'Flag for Review' "
    "button is located in the bottom bar and toggles the flag status for the current question. "
    "When a question is flagged, a small flag icon appears next to the question number in the top "
    "bar and in the navigator. Students can filter the navigator to show only flagged questions, "
    "making it easy to return to questions they want to review before submitting. Flagged questions "
    "are also highlighted on the Final Review screen before submission."
))

# 2.7 Timer & Alert
story.append(h2("2.7 Timer & Alert System"))
story.append(body(
    "The exam timer is displayed prominently in the top bar, showing time remaining in hh:mm:ss "
    "format. The timer counts down from the exam's time limit and cannot be paused or reset by the "
    "student. When 15 minutes remain, the timer turns red and a modal alert appears notifying the "
    "student. When 5 minutes remain, the timer flashes and a second alert appears. When time expires, "
    "the exam is automatically submitted with all current answers saved. In Practice Mode, the timer "
    "continues running but the exam is not auto-submitted when time expires, allowing students to "
    "complete their answers for learning purposes while still seeing how far over time they went."
))

timer_specs = [
    ["Display Format", "hh:mm:ss countdown"],
    ["Location", "Top bar, right-aligned"],
    ["15-Minute Alert", "Timer turns red + modal warning popup"],
    ["5-Minute Alert", "Timer flashes + second warning popup"],
    ["Time Expiry", "Auto-submit with all current answers saved"],
    ["Practice Mode", "Timer continues beyond 0 (shows overtime in red)"],
]
story.append(make_table(
    ["Feature", "Behavior"],
    timer_specs,
    col_widths=[110, 290]
))
story.append(Paragraph("Table 9: Timer & Alert Specifications", s_caption))

# 2.8 Review & Submit
story.append(h2("2.8 Review & Submit Flow"))
story.append(body(
    "Before final submission, students are presented with a Review Screen that shows a summary of "
    "all questions and their statuses. This screen mirrors the ACCA CBE platform's final review "
    "functionality and serves as the last checkpoint before the exam is submitted. The Review Screen "
    "displays a grid of all questions with colour-coded status indicators: green for answered, "
    "yellow for flagged, red for unanswered, and grey for unseen. Students can click on any "
    "question to jump back to it, or confirm submission by clicking the 'Submit Exam' button."
))

story.append(body(
    "The submission process requires a double confirmation: first, a 'Submit Exam' button click, "
    "then a confirmation dialog that requires the student to type 'SUBMIT' or click 'Confirm' to "
    "prevent accidental submission. Once confirmed, the exam is saved to the database as a completed "
    "attempt with all answers, timestamps, and metadata. The student is then redirected to the "
    "Exam Review screen where they can see their results and detailed analysis."
))

# 2.9 Exam History & Analytics
story.append(h2("2.9 Exam History & Analytics"))
story.append(body(
    "The Exam History screen provides a comprehensive record of all past exam attempts. Each entry "
    "includes: date and time, subject and workspace, total score and percentage, pass/fail status "
    "(using ACCA's 50% pass mark), time taken, and a breakdown by section. Students can filter "
    "and sort entries by date, subject, score, or pass/fail status. A 'Retake' button allows "
    "students to retry the same exam with fresh time, which is particularly valuable for building "
    "exam stamina and improving time management."
))

story.append(body(
    "The analytics dashboard provides visual insights into performance trends over time. Key metrics "
    "include: score trend line chart (showing progress across attempts), section performance "
    "breakdown (comparing Section A, B, and C performance), time management analysis (average time "
    "per question vs recommended), and question type accuracy (OT vs CR performance comparison). "
    "These analytics help students identify their weakest areas and focus their study efforts accordingly."
))

# 2.10 Data Model
story.append(h2("2.10 Data Model (Prisma Schema)"))
story.append(body(
    "The data model supports the full exam lifecycle, from subject creation through exam attempts "
    "to detailed analytics. The schema is designed to be flexible enough to support all ACCA exam "
    "types while remaining simple enough for the SQLite backend."
))

schema_data = [
    ["Subject", "id, name, code, level (KNOWLEDGE/SKILLS/PROFESSIONAL), createdAt", "Top-level grouping (e.g., PM, FR, SBL)"],
    ["Chapter", "id, name, subjectId, order", "Topic grouping within a subject"],
    ["Workspace", "id, name, chapterId, timeLimit, questionCount, type (OT/CR/MIXED)", "Exam container"],
    ["Question", "id, workspaceId, section (A/B/C), type (MC/MR/FIB/DD/DL/HS/HA/CR), marks, content (JSON), order", "Individual question"],
    ["QuestionOption", "id, questionId, text, isCorrect, position", "MC/MR options"],
    ["ExamAttempt", "id, userId, workspaceId, startTime, endTime, score, maxScore, status (IN_PROGRESS/COMPLETED)", "Exam session record"],
    ["ExamAnswer", "id, attemptId, questionId, answer (JSON), isFlagged, timeSpent, isCorrect", "Per-question answer"],
]
story.append(make_table(
    ["Model", "Key Fields", "Purpose"],
    schema_data,
    col_widths=[75, 215, 110]
))
story.append(Paragraph("Table 10: Prisma Data Model", s_caption))

story.append(body(
    "The Question model uses a JSON 'content' field to store question-specific data (scenario text, "
    "exhibit data, image URLs for hotspot questions, dropdown options, etc.). This flexible approach "
    "allows different question types to store their specific data without requiring separate tables "
    "for each type. The ExamAnswer model similarly uses a JSON 'answer' field to store the student's "
    "response in a format appropriate for the question type (selected options, typed text, spreadsheet "
    "data, word processor content, etc.)."
))

story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════
# SECTION 3: IMPLEMENTATION PLAN
# ═══════════════════════════════════════════════════════════════
story.append(h1("3. Implementation Plan"))
story.append(body(
    "The implementation is organized into three phases, each building on the previous one. This "
    "phased approach ensures that the core exam engine is functional before adding more complex "
    "features, and allows for iterative testing and feedback throughout the development process. "
    "Each phase has clear deliverables and acceptance criteria."
))

# Phase 1
story.append(h2("3.1 Phase 1: Core Exam Engine"))
story.append(body(
    "Phase 1 focuses on building the fundamental exam experience: the CBE-style interface layout, "
    "the four most common OT question types, the basic constructed response workspace, and the "
    "core navigation and timer systems. This phase delivers a functional exam practice tool that "
    "students can use immediately, even before the more advanced features are added."
))

phase1 = [
    ["Login Screen", "ACCA-styled login with username, branding"],
    ["Dashboard", "Subject cards with progress, quick-start buttons"],
    ["Subject Detail", "Workspace list, start exam button"],
    ["Exam Setup", "Mode selection (Timed/Practice/Study), exam summary"],
    ["Exam Session Layout", "Three-zone layout (top bar, content, bottom bar)"],
    ["Top Bar", "Candidate name, timer (hh:mm:ss), question indicator, section tabs"],
    ["Bottom Bar", "Tools, Flag, Previous/Next, Navigator"],
    ["OT: Multiple Choice", "Radio button group, auto-marking"],
    ["OT: Multiple Response", "Checkbox group, all-or-nothing marking"],
    ["OT: Fill in the Blank", "Text/number input, exact match or tolerance"],
    ["OT: Dropdown List", "Select elements, matching logic"],
    ["CR: Split Screen", "45/55 split with draggable bar"],
    ["CR: Word Processor", "Basic rich text (bold, underline, bullets, headings)"],
    ["CR: Spreadsheet", "Grid with formula bar, basic functions (SUM, IF, ROUND)"],
    ["Navigator Overlay", "Question grid with status colours, click-to-jump"],
    ["Flag for Review", "Toggle flag on current question"],
    ["Timer & Alerts", "15-min and 5-min warnings, auto-submit"],
    ["Review Screen", "Pre-submit summary of all question statuses"],
    ["Exam Review", "Post-exam score breakdown, per-question analysis"],
    ["Database & API", "Prisma schema, CRUD routes, seed data"],
]
story.append(make_table(
    ["Component", "Description"],
    phase1,
    col_widths=[120, 280]
))
story.append(Paragraph("Table 11: Phase 1 Deliverables", s_caption))

# Phase 2
story.append(h2("3.2 Phase 2: Workspace Tools & Advanced Question Types"))
story.append(body(
    "Phase 2 expands the exam engine with the remaining OT question types, enhanced spreadsheet "
    "and word processor capabilities, and the floating tool windows (calculator, scratchpad). This "
    "phase brings the practice platform closer to full fidelity with the real ACCA CBE experience."
))

phase2 = [
    ["OT: Drag and Drop", "Draggable items with drop zone targets"],
    ["OT: Hotspot", "Image with clickable coordinate detection"],
    ["OT: Hot Area", "Image with clickable rectangular regions"],
    ["Calculator (Standard)", "Floating window with basic arithmetic"],
    ["Calculator (Scientific)", "Trig, log, power functions"],
    ["Scratchpad", "Floating, resizable text area, persistent across questions"],
    ["Spreadsheet: Advanced Functions", "NPV, IRR, PV, MIRR, MAX, MIN, COUNT"],
    ["Spreadsheet: Cell Formatting", "Currency, percentage, decimal places"],
    ["Word Processor: Copy/Paste", "Copy text from question scenario area"],
    ["Highlight & Strikethrough", "Select text in question area, annotate"],
    ["Scroll Alert", "Must scroll to bottom before Next"],
    ["Reference Material", "Formula sheets, tax tables in popup"],
    ["Exam History", "Chronological list with filter and retake"],
    ["Analytics Dashboard", "Score trends, section breakdown, time analysis"],
]
story.append(make_table(
    ["Component", "Description"],
    phase2,
    col_widths=[120, 280]
))
story.append(Paragraph("Table 12: Phase 2 Deliverables", s_caption))

# Phase 3
story.append(h2("3.3 Phase 3: Analytics, Polish & Professional Features"))
story.append(body(
    "Phase 3 focuses on advanced analytics, professional-level features, and polish. This includes "
    "the SBL/SBR professional exam format with presentation slides, advanced marking guidance for "
    "CR questions, keyboard shortcuts, and UI refinements based on user testing feedback."
))

phase3 = [
    ["Professional Exam Format", "SBL 4-hour format, presentation slide tool"],
    ["CR Marking Guidance", "Model answers with marking scheme breakdown"],
    ["Keyboard Shortcuts", "Ctrl+C/V/X/Z/B/U, Tab for spreadsheet, arrow keys"],
    ["Wrap Text Feature", "Toggle text wrapping in question area"],
    ["Seed Data: Rich Content", "4 ACCA subjects with 50+ questions, realistic scenarios"],
    ["Performance Analytics", "Weak area identification, study recommendations"],
    ["Accessibility", "Screen reader support, keyboard-only navigation"],
    ["Mobile Responsive", "Tablet-friendly layout for studying on-the-go"],
    ["Sound Alerts", "Timer warning audio cues"],
    ["UI Polish", "Animations, transitions, loading states, error handling"],
]
story.append(make_table(
    ["Component", "Description"],
    phase3,
    col_widths=[120, 280]
))
story.append(Paragraph("Table 13: Phase 3 Deliverables", s_caption))

story.append(Spacer(1, 10*mm))
story.append(hr())

story.append(body(
    "This blueprint provides a complete roadmap for building an ACCA CBE practice platform that "
    "faithfully replicates the real exam experience. Each component has been designed based on "
    "thorough research of the official ACCA CBE platform, and the phased implementation plan "
    "ensures that students can begin practicing with core features while advanced capabilities "
    "are developed incrementally. The next step is to review this blueprint, discuss any desired "
    "changes, and then begin implementation."
))

# ── Build PDF ──
doc.build(story)
print(f"Blueprint PDF generated: {output_path}")
