import io
import json
from collections import Counter
from datetime import datetime, timezone
from html import escape
from flask import Blueprint, send_file, jsonify, request
from reportlab.lib.pagesizes import landscape, letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Flowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from backend.models import (
    Achievement,
    Event,
    FacultyProfile,
    Placement,
    PlacementOutcomeStatus,
    PlacementOutcomeVerification,
    Project,
    StudentProfile,
    VerificationStatus,
    UserRole,
)
from backend.auth import require_role
from backend.analytics.department_analytics import build_department_snapshot
from backend.placement_data import placement_outcomes_with_ids, placement_summary

pdf_bp = Blueprint('pdf', __name__, url_prefix='/api/pdf')

TOPIC_REPORTS = {
    'overview': 'Department Overview',
    'academics': 'Academic Performance',
    'placements': 'Placement Outcomes',
    'faculty': 'Faculty Profile',
    'research': 'Research and Innovation',
    'events': 'Events and Activities',
    'support': 'Student Support Indicators',
}

_REPORT_NAVY = colors.HexColor('#12304A')
_REPORT_BLUE = colors.HexColor('#168AAD')
_REPORT_CYAN = colors.HexColor('#25B7D3')
_REPORT_GREEN = colors.HexColor('#36A66A')
_REPORT_GOLD = colors.HexColor('#E6A23C')
_REPORT_PALE = colors.HexColor('#F1F7FA')
_REPORT_BORDER = colors.HexColor('#A8D4E1')


class TopicBarChart(Flowable):
    def __init__(self, title, rows):
        super().__init__()
        self.title = title
        self.rows = [(str(label), max(0, float(value))) for label, value in rows if value is not None]
        self.width = 500
        self.height = max(100, 42 + len(self.rows) * 25)

    def wrap(self, available_width, available_height):
        self.width = available_width
        return self.width, self.height

    def draw(self):
        canvas = self.canv
        canvas.saveState()
        canvas.setFillColor(_REPORT_NAVY)
        canvas.setFont('Helvetica-Bold', 10)
        canvas.drawString(0, self.height - 13, self.title[:90])
        if not self.rows:
            canvas.setFillColor(colors.HexColor('#64748B'))
            canvas.setFont('Helvetica-Oblique', 9)
            canvas.drawString(0, self.height - 35, 'No chart data is currently available for this topic.')
            canvas.restoreState()
            return

        label_width = min(150, self.width * 0.34)
        bar_width = max(80, self.width - label_width - 44)
        max_value = max((value for _, value in self.rows), default=0) or 1
        palette = [_REPORT_BLUE, _REPORT_CYAN, _REPORT_GREEN, _REPORT_GOLD]
        row_height = 25
        for index, (label, value) in enumerate(self.rows):
            y = self.height - 40 - (index + 1) * row_height
            canvas.setFillColor(colors.HexColor('#334155'))
            canvas.setFont('Helvetica', 8)
            canvas.drawString(0, y + 3, label[:28])
            canvas.setFillColor(colors.HexColor('#E6EEF2'))
            canvas.roundRect(label_width, y, bar_width, 13, 3, stroke=0, fill=1)
            if value > 0:
                canvas.setFillColor(palette[index % len(palette)])
                canvas.roundRect(label_width, y, max(2, bar_width * value / max_value), 13, 3, stroke=0, fill=1)
            canvas.setFillColor(_REPORT_NAVY)
            canvas.setFont('Helvetica-Bold', 8)
            canvas.drawRightString(self.width, y + 3, f'{value:g}')
        canvas.restoreState()


def _report_frame(canvas, document):
    page_width, page_height = letter
    canvas.saveState()
    canvas.setStrokeColor(_REPORT_BORDER)
    canvas.setLineWidth(1.4)
    canvas.roundRect(18, 18, page_width - 36, page_height - 36, 10, stroke=1, fill=0)
    canvas.setStrokeColor(_REPORT_CYAN)
    canvas.setLineWidth(0.7)
    canvas.roundRect(24, 24, page_width - 48, page_height - 48, 7, stroke=1, fill=0)
    canvas.setFillColor(_REPORT_NAVY)
    canvas.roundRect(18, page_height - 55, page_width - 36, 37, 9, stroke=0, fill=1)
    canvas.setFillColor(colors.white)
    canvas.setFont('Helvetica-Bold', 9)
    canvas.drawString(34, page_height - 40, 'BEC BAGALKOTE  |  AIML DEPARTMENT DIGITAL TWIN')
    canvas.setStrokeColor(_REPORT_GREEN)
    canvas.setLineWidth(2)
    canvas.line(34, 34, page_width - 34, 34)
    canvas.setFillColor(colors.HexColor('#64748B'))
    canvas.setFont('Helvetica', 8)
    canvas.drawString(34, 23, 'Aggregate report · Generated from records available at generation time')
    canvas.drawRightString(page_width - 34, 23, f'Page {document.page}')
    canvas.restoreState()


def _safe_metric(value, suffix=''):
    if value is None:
        return 'Not recorded'
    if isinstance(value, float):
        value = f'{value:.2f}'.rstrip('0').rstrip('.')
    return f'{value}{suffix}'


def _topic_report_data(topic):
    snapshot = build_department_snapshot()
    metrics = snapshot['metrics']
    analytics = snapshot['analytics']
    support = snapshot['early_support']
    approved_faculty = FacultyProfile.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).all()
    approved_events = Event.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).all()
    approved_achievements = Achievement.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).all()
    approved_projects = Project.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).count()
    approved_placements = Placement.query.filter_by(
        verification_status=VerificationStatus.APPROVED
    ).all()

    if topic == 'overview':
        return {
            'metrics': [
                ('Students', metrics['total_students']),
                ('Faculty', metrics['total_faculty']),
                ('Alumni', metrics['total_alumni']),
                ('Verified placements', metrics['verified_placements']),
                ('Approved events', metrics['total_events']),
                ('Approved projects', metrics['total_projects']),
            ],
            'charts': [
                ('Department records', [
                    ('Students', metrics['total_students']),
                    ('Faculty', metrics['total_faculty']),
                    ('Alumni', metrics['total_alumni']),
                    ('Placements', metrics['verified_placements']),
                    ('Events', metrics['total_events']),
                ]),
                ('Academic support distribution', [
                    ('Normal', support['normal']),
                    ('Needs attention', support['attention']),
                    ('Mentoring', support['mentoring']),
                ]),
            ],
            'notes': ['Counts summarize available database records. No individual student information is included.'],
        }

    if topic == 'academics':
        return {
            'metrics': [
                ('Students in records', metrics['total_students']),
                ('Average recorded CGPA', _safe_metric(metrics['avg_cgpa'])),
                ('Average attendance', _safe_metric(metrics['average_attendance_pct'], '%')),
                ('Semesters represented', len(analytics['semester_distribution'])),
            ],
            'charts': [
                ('Students by semester', [
                    (item['semester'], item['count']) for item in analytics['semester_distribution']
                ]),
                ('CGPA distribution', [
                    (item['range'], item['count']) for item in analytics['cgpa_distribution']
                ]),
                ('Attendance distribution', [
                    (item['range'], item['count']) for item in analytics['attendance_distribution']
                ]),
                ('Recorded average SGPA by semester', [
                    (f"Sem {item['semester']}", item['average_sgpa'])
                    for item in analytics['semester_performance']
                ]),
            ],
            'notes': ['Academic information is presented as aggregate statistics; no student names, USNs, or individual marks are included.'],
        }

    if topic == 'placements':
        summary = placement_summary()
        batch_rows = summary.get('batch_analytics', [])
        official_rates = [('2023 (official)', 98.24), ('2024 (official)', 82.08), ('2025 (official)', 88.88)]
        return {
            'metrics': [
                ('Verified placement records', metrics['verified_placements']),
                ('Final-year placement rate', _safe_metric(metrics['placement_pct'], '%')),
                ('Average verified package', _safe_metric(metrics['average_package_lpa'], ' LPA')),
                ('Highest verified package', _safe_metric(metrics['highest_package_lpa'], ' LPA')),
                ('Records in consolidated report data', summary.get('total_records', 0)),
            ],
            'charts': [
                ('Verified package distribution', [
                    (item['range'], item['count']) for item in analytics['package_distribution']
                ]),
                ('Consolidated records by batch', [
                    (str(item['batch']), item['total_records']) for item in batch_rows
                ]),
                ('Published historical placement rates', official_rates),
            ],
            'notes': [
                'Database placement metrics include approved records only. Individual student names and offer details are excluded.',
                'Historical rates are published by the official department page and are shown separately from the live database summary: https://becbgk.edu/departments/ug/ai-and-ml/placements',
            ],
        }

    if topic == 'faculty':
        designation_counts = Counter(profile.designation or 'Not listed' for profile in approved_faculty)
        qualification_counts = Counter(
            'Doctoral qualification listed' if 'ph.d' in (profile.qualification or '').lower()
            or 'phd' in (profile.qualification or '').lower()
            else 'Other / not listed'
            for profile in approved_faculty
        )
        publication_count = 0
        subject_count = 0
        for profile in approved_faculty:
            try:
                publications = json.loads(profile.publications_json or '[]')
                subjects = json.loads(profile.subjects_handled_json or '[]')
            except (TypeError, ValueError):
                publications, subjects = [], []
            if isinstance(publications, list):
                publication_count += len(publications)
            if isinstance(subjects, list):
                subject_count += len(subjects)
        return {
            'metrics': [
                ('Approved faculty profiles', len(approved_faculty)),
                ('Publications listed', publication_count),
                ('Subjects recorded', subject_count),
                ('Doctoral qualification listed', qualification_counts.get('Doctoral qualification listed', 0)),
            ],
            'charts': [
                ('Faculty by designation', list(designation_counts.items())),
                ('Qualification information', list(qualification_counts.items())),
                ('Faculty activity counts', [
                    ('Publications', publication_count),
                    ('Subjects recorded', subject_count),
                ]),
            ],
            'notes': ['Only aggregate counts from approved faculty profiles are included.'],
        }

    if topic == 'research':
        achievement_categories = Counter(item.category or 'Other' for item in approved_achievements)
        publication_count = 0
        for profile in approved_faculty:
            try:
                publications = json.loads(profile.publications_json or '[]')
            except (TypeError, ValueError):
                publications = []
            if isinstance(publications, list):
                publication_count += len(publications)
        return {
            'metrics': [
                ('Approved projects', approved_projects),
                ('Approved achievements', len(approved_achievements)),
                ('Faculty publications listed', publication_count),
            ],
            'charts': [
                ('Research and innovation records', [
                    ('Projects', approved_projects),
                    ('Achievements', len(approved_achievements)),
                    ('Publications', publication_count),
                ]),
                ('Achievement categories', list(achievement_categories.items())),
            ],
            'notes': ['Counts reflect approved database entries and listed faculty publication records; this report does not assess research quality.'],
        }

    if topic == 'events':
        category_counts = Counter(item.category or 'Other' for item in approved_events)
        participants_by_category = Counter()
        for event in approved_events:
            participants_by_category[event.category or 'Other'] += max(0, event.participant_count or 0)
        return {
            'metrics': [
                ('Approved events', len(approved_events)),
                ('Recorded participants', sum(max(0, event.participant_count or 0) for event in approved_events)),
                ('Event categories', len(category_counts)),
            ],
            'charts': [
                ('Approved events by category', list(category_counts.items())),
                ('Recorded participants by category', list(participants_by_category.items())),
            ],
            'notes': ['Only aggregate counts for approved events are shown; coordinator contact details are excluded.'],
        }

    if topic == 'support':
        return {
            'metrics': [
                ('Students represented', metrics['total_students']),
                ('Normal indicator', support['normal']),
                ('Needs attention indicator', support['attention']),
                ('Requires mentoring indicator', support['mentoring']),
            ],
            'charts': [
                ('Rule-based support indicators', [
                    ('Normal', support['normal']),
                    ('Needs attention', support['attention']),
                    ('Requires mentoring', support['mentoring']),
                ]),
                ('Attendance distribution', [
                    (item['range'], item['count']) for item in analytics['attendance_distribution']
                ]),
            ],
            'notes': [
                'These are transparent rule-based indicators, not a validated predictive model or diagnosis.',
                'Normal: CGPA at least 7.5 and attendance at least 80%; mentoring: CGPA below 6.5 or attendance below 75%; remaining records are categorized as needs attention.',
                'Only cohort aggregates are included. Student names, USNs, and individual academic records are not included.',
            ],
        }

    raise ValueError(f'Unsupported report topic: {topic}')


@pdf_bp.route('/topic-report', methods=['GET'])
def generate_topic_pdf():
    topic = (request.args.get('topic') or '').strip().lower()
    if topic not in TOPIC_REPORTS:
        return jsonify({
            'error': 'Choose a supported report topic.',
            'topics': [{'id': key, 'label': label} for key, label in TOPIC_REPORTS.items()],
        }), 400

    report_data = _topic_report_data(topic)
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=42,
        leftMargin=42,
        topMargin=76,
        bottomMargin=52,
        title=f"BEC AIML - {TOPIC_REPORTS[topic]}",
        author='BEC AIML Department Digital Twin',
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'TopicTitle',
        parent=styles['Title'],
        fontName='Helvetica-Bold',
        fontSize=21,
        leading=25,
        textColor=_REPORT_NAVY,
        alignment=0,
        spaceAfter=5,
    )
    subtitle_style = ParagraphStyle(
        'TopicSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=_REPORT_BLUE,
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        'TopicSection',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=12,
        textColor=_REPORT_NAVY,
        spaceBefore=9,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        'TopicBody',
        parent=styles['BodyText'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor('#334155'),
        spaceAfter=4,
    )
    story = [
        Paragraph(escape(TOPIC_REPORTS[topic]), title_style),
        Paragraph(
            f"Department of Artificial Intelligence &amp; Machine Learning · "
            f"Generated {datetime.now(timezone.utc).astimezone().strftime('%d %b %Y, %I:%M %p %Z')}",
            subtitle_style,
        ),
        HRFlowable(width='100%', thickness=2, color=_REPORT_CYAN, spaceAfter=10),
        Paragraph('Topic Summary', section_style),
    ]

    metrics = report_data['metrics']
    metric_cells = []
    for label, value in metrics:
        metric_cells.append([
            Paragraph(f'<b>{escape(str(label))}</b>', body_style),
            Paragraph(escape(str(value)), body_style),
        ])
    if len(metric_cells) % 2:
        metric_cells.append([Paragraph('', body_style), Paragraph('', body_style)])
    metric_rows = [
        [metric_cells[index][0], metric_cells[index][1],
         metric_cells[index + 1][0], metric_cells[index + 1][1]]
        for index in range(0, len(metric_cells), 2)
    ]
    metric_table = Table(metric_rows, colWidths=[145, 95, 145, 95], hAlign='LEFT')
    metric_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), _REPORT_PALE),
        ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#DCEEF4')),
        ('BACKGROUND', (2, 0), (2, -1), colors.HexColor('#E6F4EA')),
        ('GRID', (0, 0), (-1, -1), 0.45, _REPORT_BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 7),
        ('RIGHTPADDING', (0, 0), (-1, -1), 7),
        ('TOPPADDING', (0, 0), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
    ]))
    story.extend([metric_table, Spacer(1, 8), Paragraph('Graphs &amp; Charts', section_style)])
    for chart_title, rows in report_data['charts']:
        story.append(TopicBarChart(chart_title, rows))
        story.append(Spacer(1, 6))
    story.append(Paragraph('Data Notes', section_style))
    story.extend(Paragraph(f'• {escape(note)}', body_style) for note in report_data['notes'])
    document.build(story, onFirstPage=_report_frame, onLaterPages=_report_frame)
    buffer.seek(0)
    return send_file(
        buffer,
        as_attachment=True,
        download_name=f"BEC_AIML_{topic}_report.pdf",
        mimetype='application/pdf',
    )


def _placement_detail_rows():
    outcomes = placement_outcomes_with_ids()
    status_by_id = {
        row.outcome_key: row.status for row in PlacementOutcomeStatus.query.all()
    }
    verification_by_id = {
        row.outcome_key: row.status for row in PlacementOutcomeVerification.query.all()
    }
    rows = []
    for outcome in outcomes:
        rows.append({
            'batch': outcome['batch'],
            'candidate': outcome['candidate'],
            'company': outcome['company'],
            'details': ' · '.join(filter(None, (outcome['outcome_type'], outcome['details']))),
            'package': outcome['package_display'],
            'status': status_by_id.get(outcome['outcome_id'], 'Reported'),
            'verification': verification_by_id.get(outcome['outcome_id'], 'Unverified'),
            'source': 'Consolidated report data',
        })

    database_placements = Placement.query.order_by(
        Placement.placement_year, Placement.batch, Placement.company_name
    ).all()
    for placement in database_placements:
        student = placement.student
        rows.append({
            'batch': f"{placement.placement_year} · {placement.batch}",
            'candidate': (
                student.user.full_name
                if student and student.user else 'Name not recorded'
            ),
            'company': placement.company_name,
            'details': placement.job_role or 'Role not recorded',
            'package': f"₹{placement.package_lpa:.2f} LPA",
            'status': 'Not separately tracked',
            'verification': placement.verification_status or 'Not recorded',
            'source': 'Department database',
        })
    return rows


def _placement_detail_frame(canvas, document):
    page_width, page_height = landscape(letter)
    canvas.saveState()
    canvas.setStrokeColor(_REPORT_BORDER)
    canvas.setLineWidth(1.5)
    canvas.roundRect(16, 16, page_width - 32, page_height - 32, 9, stroke=1, fill=0)
    canvas.setStrokeColor(_REPORT_CYAN)
    canvas.setLineWidth(0.7)
    canvas.roundRect(22, 22, page_width - 44, page_height - 44, 6, stroke=1, fill=0)
    canvas.setFillColor(_REPORT_NAVY)
    canvas.roundRect(16, page_height - 53, page_width - 32, 36, 8, stroke=0, fill=1)
    canvas.setFillColor(colors.white)
    canvas.setFont('Helvetica-Bold', 9)
    canvas.drawString(30, page_height - 39, 'BEC BAGALKOTE  |  CONFIDENTIAL AIML PLACEMENT REPORT')
    canvas.setStrokeColor(_REPORT_GREEN)
    canvas.setLineWidth(2)
    canvas.line(30, 32, page_width - 30, 32)
    canvas.setFillColor(colors.HexColor('#64748B'))
    canvas.setFont('Helvetica', 7.5)
    canvas.drawString(30, 21, 'HOD/Faculty authorized · Contains candidate-level information')
    canvas.drawRightString(page_width - 30, 21, f'Page {document.page}')
    canvas.restoreState()


@pdf_bp.route('/placement-detail-report', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def generate_detailed_placement_pdf():
    rows = _placement_detail_rows()
    summary = placement_summary()
    packages = [
        float(outcome['package_lpa'])
        for outcome in placement_outcomes_with_ids()
        if outcome['package_lpa'] is not None
    ]
    packages.extend(
        float(placement.package_lpa)
        for placement in Placement.query.all()
        if placement.package_lpa is not None
    )
    company_counts = Counter(row['company'] for row in rows if row['company'])
    batch_counts = Counter(row['batch'] for row in rows if row['batch'])
    package_bands = Counter()
    for package in packages:
        if package < 5:
            package_bands['Below 5 LPA'] += 1
        elif package <= 8:
            package_bands['5–8 LPA'] += 1
        else:
            package_bands['Above 8 LPA'] += 1

    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=landscape(letter),
        rightMargin=28,
        leftMargin=28,
        topMargin=68,
        bottomMargin=46,
        title='BEC AIML Detailed Placement Report',
        author='BEC AIML Department Digital Twin',
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'PlacementReportTitle',
        parent=styles['Title'],
        fontName='Helvetica-Bold',
        fontSize=19,
        leading=23,
        textColor=_REPORT_NAVY,
        alignment=0,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        'PlacementReportBody',
        parent=styles['BodyText'],
        fontName='Helvetica',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#334155'),
    )
    cell_style = ParagraphStyle(
        'PlacementReportCell',
        parent=body_style,
        fontSize=7,
        leading=8.5,
    )
    story = [
        Paragraph('Detailed Placement &amp; Internship Outcomes', title_style),
        Paragraph(
            f"{len(rows)} outcome records · {len(company_counts)} companies · "
            f"Generated {datetime.now(timezone.utc).astimezone().strftime('%d %b %Y, %I:%M %p %Z')}",
            ParagraphStyle(
                'PlacementReportSubtitle',
                parent=body_style,
                fontSize=9,
                textColor=_REPORT_BLUE,
                spaceAfter=8,
            ),
        ),
        Paragraph(
            'This report combines the consolidated departmental outcome list with placement records in the database. '
            'Rows identify their source and verification state. Multiple rows may represent offers or upgrades for one candidate; '
            'the sources are not automatically deduplicated, so the record total is not a unique-student count.',
            body_style,
        ),
        Spacer(1, 8),
        TopicBarChart('Official department page · published placement rates (%)', [
            ('2023', 98.24), ('2024', 82.08), ('2025', 88.88)
        ]),
        Spacer(1, 5),
        TopicBarChart('Records by batch · all included sources', list(batch_counts.items())[:12]),
        Spacer(1, 5),
        TopicBarChart('Most represented companies · all included sources', company_counts.most_common(10)),
        Spacer(1, 5),
        TopicBarChart('Listed annual package bands · database and consolidated records', list(package_bands.items())),
        Spacer(1, 8),
        Paragraph('Complete outcome list', ParagraphStyle(
            'PlacementTableHeading',
            parent=body_style,
            fontName='Helvetica-Bold',
            fontSize=11,
            textColor=_REPORT_NAVY,
            spaceAfter=6,
        )),
    ]
    headers = ('Batch', 'Candidate', 'Company', 'Outcome / role details', 'Package', 'Status', 'Verification', 'Source')
    table_rows = [[Paragraph(f'<b>{escape(header)}</b>', cell_style) for header in headers]]
    for row in rows:
        table_rows.append([
            Paragraph(escape(str(row[key] or '—')).replace('₹', 'INR '), cell_style)
            for key in ('batch', 'candidate', 'company', 'details', 'package', 'status', 'verification', 'source')
        ])
    table = Table(
        table_rows,
        colWidths=[48, 105, 100, 145, 78, 82, 82, 85],
        repeatRows=1,
        hAlign='LEFT',
    )
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), _REPORT_NAVY),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('GRID', (0, 0), (-1, -1), 0.45, _REPORT_BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, _REPORT_PALE]),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(table)
    story.extend([
        Spacer(1, 8),
        Paragraph(
            f"Consolidated report-list summary: {summary['total_records']} outcomes, "
            f"{summary['confirmed_package_records']} with a listed annual package, "
            f"average listed package {_safe_metric(summary['average_package_lpa'], ' LPA')}. "
            'Historical placement rates are published on the '
            '<link href="https://becbgk.edu/departments/ug/ai-and-ml/placements" color="#168AAD">official department placement page</link>; '
            'that page publishes rates and highlight photos, '
            'not candidate-level names or employer rows.',
            body_style,
        ),
        Paragraph(
            'The consolidated report data is supplied source material and has not been independently verified against offer letters. '
            'Use the verification column and department database status for record-level review.',
            ParagraphStyle('PlacementReportCaveat', parent=body_style, textColor=colors.HexColor('#9A3412'), spaceBefore=5),
        ),
    ])
    document.build(story, onFirstPage=_placement_detail_frame, onLaterPages=_placement_detail_frame)
    buffer.seek(0)
    return send_file(
        buffer,
        mimetype='application/pdf',
        as_attachment=True,
        download_name='BEC_AIML_Detailed_Placement_Report.pdf',
    )

@pdf_bp.route('/student-report/<int:student_id>', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY, UserRole.STUDENT])
def generate_student_pdf(student_id):
    student = StudentProfile.query.get(student_id)
    if not student:
        return jsonify({'error': 'Student not found.'}), 404
    if (
        request.current_user.role == UserRole.STUDENT
        and student.user_id != request.current_user.id
    ):
        return jsonify({'error': 'Students can only download their own report.'}), 403
        
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    story = []
    styles = getSampleStyleSheet()
    
    # Title
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontSize=18,
        textColor=colors.HexColor('#0f172a'),
        alignment=1,
        spaceAfter=6
    )
    subtitle_style = ParagraphStyle(
        'SubTitle',
        parent=styles['Normal'],
        fontSize=12,
        textColor=colors.HexColor('#1e40af'),
        alignment=1,
        spaceAfter=15
    )
    
    story.append(Paragraph("BASAVESHWAR ENGINEERING COLLEGE, BAGALKOTE", title_style))
    story.append(Paragraph("DEPARTMENT OF ARTIFICIAL INTELLIGENCE & MACHINE LEARNING", subtitle_style))
    story.append(Paragraph("<b>DIGITAL TWIN - OFFICIAL STUDENT PERFORMANCE & READINESS REPORT</b>", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1e40af'), spaceAfter=15))
    
    # Student Metadata Table
    meta_data = [
        [Paragraph("<b>Student Name:</b>", styles['Normal']), Paragraph(student.user.full_name, styles['Normal']),
         Paragraph("<b>USN:</b>", styles['Normal']), Paragraph(student.usn, styles['Normal'])],
        [Paragraph("<b>Semester & Sec:</b>", styles['Normal']), Paragraph(f"{student.semester}th Sem '{student.section}'", styles['Normal']),
         Paragraph("<b>Current CGPA:</b>", styles['Normal']), Paragraph(str(student.cgpa), styles['Normal'])],
        [Paragraph("<b>College Email:</b>", styles['Normal']), Paragraph(student.college_email or student.user.email, styles['Normal']),
         Paragraph("<b>Attendance:</b>", styles['Normal']), Paragraph(f"{student.attendance_pct}%", styles['Normal'])]
    ]
    meta_table = Table(meta_data, colWidths=[110, 160, 110, 160])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('PADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 15))
    
    # Projects section
    h2_style = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=14, textColor=colors.HexColor('#0f172a'), spaceAfter=8)
    story.append(Paragraph("Verified Projects Portfolio", h2_style))
    
    projects = [p for p in student.projects if p.verification_status == VerificationStatus.APPROVED]
    if projects:
        p_data = [["Title", "Technologies Used", "Status"]]
        for p in projects:
            p_data.append([p.title, p.technologies, p.verification_status])
        p_table = Table(p_data, colWidths=[200, 240, 100])
        p_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1e40af')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
            ('PADDING', (0,0), (-1,-1), 6),
        ]))
        story.append(p_table)
    else:
        story.append(Paragraph("<i>No verified projects recorded.</i>", styles['Normal']))
        
    story.append(Spacer(1, 15))
    
    # Certifications
    story.append(Paragraph("Verified Industry Certifications", h2_style))
    certs = [c for c in student.certifications if c.verification_status == VerificationStatus.APPROVED]
    if certs:
        c_data = [["Certification Title", "Issuing Organization", "Issue Date"]]
        for c in certs:
            c_data.append([c.title, c.issuing_organization, c.issue_date or '2026'])
        c_table = Table(c_data, colWidths=[220, 220, 100])
        c_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0f172a')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
            ('PADDING', (0,0), (-1,-1), 6),
        ]))
        story.append(c_table)
    else:
        story.append(Paragraph("<i>No verified certifications recorded.</i>", styles['Normal']))
        
    story.append(Spacer(1, 20))
    story.append(Paragraph("<b>Verified & Generated by BEC AIML Digital Twin System</b>", ParagraphStyle('Foot', parent=styles['Normal'], fontSize=9, textColor=colors.gray, alignment=1)))
    
    doc.build(story)
    buffer.seek(0)
    return send_file(buffer, as_attachment=True, download_name=f"BEC_AIML_{student.usn}_Report.pdf", mimetype='application/pdf')

@pdf_bp.route('/department-report', methods=['GET'])
@require_role([UserRole.HOD, UserRole.FACULTY])
def generate_department_pdf():
    snapshot = build_department_snapshot()
    metrics = snapshot['metrics']
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    story = []
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle('DocTitle', parent=styles['Heading1'], fontSize=18, textColor=colors.HexColor('#0f172a'), alignment=1, spaceAfter=6)
    subtitle_style = ParagraphStyle('SubTitle', parent=styles['Normal'], fontSize=12, textColor=colors.HexColor('#1e40af'), alignment=1, spaceAfter=15)
    
    story.append(Paragraph("BASAVESHWAR ENGINEERING COLLEGE, BAGALKOTE", title_style))
    story.append(Paragraph("DEPARTMENT OF ARTIFICIAL INTELLIGENCE & MACHINE LEARNING", subtitle_style))
    story.append(Paragraph("<b>DIGITAL TWIN - OFFICIAL EXECUTIVE DEPARTMENT SUMMARY REPORT</b>", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1e40af'), spaceAfter=15))
    
    # Key Stats Table
    def metric_text(value, suffix=''):
        return 'Not available' if value is None else f'{value}{suffix}'

    stats_data = [
        ["Total Enrolled Students", str(metrics['total_students']),
         "Department Faculty", str(metrics['total_faculty'])],
        ["Verified Placements", str(metrics['verified_placements']),
         "Verified Events", str(metrics['total_events'])],
        ["Final-Year Placement Rate", metric_text(metrics['placement_pct'], '%'),
         "Average Verified Package", metric_text(metrics['average_package_lpa'], ' LPA')],
        ["Average CGPA", metric_text(metrics['avg_cgpa']),
         "Average Attendance", metric_text(metrics['average_attendance_pct'], '%')],
        ["Verified Projects", str(metrics['total_projects']),
         "Faculty Publications", str(metrics['faculty_publications'])],
    ]
    t = Table(stats_data, colWidths=[140, 130, 140, 130])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f1f5f9')),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('PADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t)
    story.append(Spacer(1, 16))

    story.append(Paragraph("Cohort Analytics (Aggregate)", styles['Heading2']))
    story.append(Paragraph(
        "The tables below summarize current recorded profiles; no individual student records are included.",
        styles['Normal']
    ))
    story.append(Spacer(1, 8))

    def add_distribution_table(title, rows, value_heading):
        story.append(Paragraph(title, styles['Heading3']))
        table_data = [["Category", value_heading]]
        table_data.extend([[item['range'], str(item['count'])] for item in rows])
        distribution_table = Table(table_data, colWidths=[390, 110], repeatRows=1)
        distribution_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('PADDING', (0, 0), (-1, -1), 6),
        ]))
        story.append(distribution_table)
        story.append(Spacer(1, 10))

    analytics = snapshot['analytics']
    add_distribution_table(
        "CGPA Distribution",
        analytics['cgpa_distribution'],
        "Student records"
    )
    add_distribution_table(
        "Attendance Distribution",
        analytics['attendance_distribution'],
        "Student records"
    )
    add_distribution_table(
        "Verified Placement Package Distribution",
        analytics['package_distribution'],
        "Placement records"
    )

    support = snapshot['early_support']
    story.append(Paragraph("Academic Support Indicators (Rule-Based)", styles['Heading3']))
    support_table = Table([
        ["Normal", "Needs Attention", "Requires Mentoring"],
        [str(support['normal']), str(support['attention']), str(support['mentoring'])],
    ], colWidths=[180, 180, 180])
    support_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
        ('PADDING', (0, 0), (-1, -1), 7),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
    ]))
    story.append(support_table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("Semester-wise Recorded SGPA", styles['Heading2']))
    performance = analytics['semester_performance']
    if performance:
        performance_data = [["Semester", "Average SGPA", "Student Records"]]
        performance_data.extend([
            [
                f"Semester {item['semester']}",
                metric_text(item['average_sgpa']),
                str(item['students_with_record']),
            ]
            for item in performance
        ])
        performance_table = Table(performance_data, colWidths=[180, 180, 180])
        performance_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('PADDING', (0, 0), (-1, -1), 6),
        ]))
        story.append(performance_table)
    else:
        story.append(Paragraph("No semester SGPA history is recorded.", styles['Normal']))
    story.append(Spacer(1, 20))
    story.append(Paragraph(
        f"<b>Live database snapshot generated at {snapshot['synchronization']['last_synchronized_at']}</b>",
        ParagraphStyle('Foot', parent=styles['Normal'], fontSize=9, textColor=colors.gray, alignment=1)
    ))
    
    doc.build(story)
    buffer.seek(0)
    return send_file(buffer, as_attachment=True, download_name="BEC_AIML_Department_Executive_Report.pdf", mimetype='application/pdf')
