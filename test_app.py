import unittest
from backend.app import create_app
from backend.models import (
    AlumniMentorProfile,
    AlumniProfile,
    Event,
    Placement,
    StudentProfile,
    User,
    db,
)
from backend.placement_data import PLACEMENT_OUTCOMES
from backend.routes.pdf_routes import _placement_detail_rows, _topic_report_data
from seed_data import run_seed
from datetime import date, datetime, timedelta

class TestDigitalTwinApp(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app({
            'TESTING': True,
            'SQLALCHEMY_DATABASE_URI': 'sqlite:///:memory:',
        })
        run_seed(cls.app)

    def setUp(self):
        self.client = self.app.test_client()

    def login_headers(self, email):
        response = self.client.post('/api/auth/login', json={
            'email': email,
            'password': 'Password123',
        })
        self.assertEqual(response.status_code, 200, response.get_json())
        return {'Authorization': f"Bearer {response.get_json()['token']}"}

    def test_1_public_apis(self):
        # 1. Test public faculty endpoint
        res = self.client.get('/api/public/faculty')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertGreaterEqual(data['count'], 1)

        # 2. Test public achievements endpoint
        res = self.client.get('/api/public/achievements')
        self.assertEqual(res.status_code, 200)
        for achievement in res.get_json()['data']:
            self.assertNotIn('user_id', achievement)
            self.assertNotIn('user_name', achievement)

        # 3. Test public placements endpoint
        res = self.client.get('/api/public/placements')
        self.assertEqual(res.status_code, 200)
        self.assertNotIn('records', res.get_json())

        events = self.client.get('/api/public/events').get_json()
        for event in events['data']:
            self.assertNotIn('student_coordinator', event)

        # 4. Test public summary endpoint
        res = self.client.get('/api/public/department-summary')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()['college'], 'Basaveshwar Engineering College, Bagalkote')

        twin = self.client.get('/api/public/digital-twin-summary')
        self.assertEqual(twin.status_code, 200)
        twin_data = twin.get_json()
        with self.app.app_context():
            self.assertEqual(twin_data['metrics']['total_students'], StudentProfile.query.count())
        self.assertNotIn('students', twin_data)
        self.assertNotIn('student_records', twin_data)
        self.assertNotIn('placement_outcomes', twin_data)
        self.assertEqual(twin_data['placement_summary']['total_records'], 40)
        self.assertEqual(twin_data['placement_summary']['average_package_lpa'], 4.54)
        self.assertIn('semester_performance', twin_data['analytics'])

    def test_public_topic_reports_generate_branded_pdf(self):
        for topic in ('overview', 'academics', 'placements', 'faculty', 'research', 'events', 'support'):
            with self.subTest(topic=topic):
                response = self.client.get(f'/api/pdf/topic-report?topic={topic}')
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.mimetype, 'application/pdf')
                self.assertTrue(response.data.startswith(b'%PDF'))
                self.assertGreater(len(response.data), 1500)

        invalid = self.client.get('/api/pdf/topic-report?topic=unknown')
        self.assertEqual(invalid.status_code, 400)
        self.assertIn('topics', invalid.get_json())

    def test_detailed_placement_pdf_is_role_protected_and_includes_all_rows(self):
        endpoint = '/api/pdf/placement-detail-report'
        self.assertEqual(self.client.get(endpoint).status_code, 401)
        student_headers = self.login_headers('2ba22ai042@becbgk.edu')
        self.assertEqual(self.client.get(endpoint, headers=student_headers).status_code, 403)

        hod_headers = self.login_headers('hod.aiml@becbgk.edu')
        response = self.client.get(endpoint, headers=hod_headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, 'application/pdf')
        self.assertTrue(response.data.startswith(b'%PDF'))
        self.assertGreater(len(response.data), 2000)

        with self.app.app_context():
            rows = _placement_detail_rows()
            self.assertEqual(
                sum(row['source'] == 'Consolidated report data' for row in rows),
                len(PLACEMENT_OUTCOMES),
            )
            self.assertEqual(
                sum(row['source'] == 'Department database' for row in rows),
                Placement.query.count(),
            )
            public_report = repr(_topic_report_data('placements'))
            for row in rows:
                self.assertNotIn(row['candidate'], public_report)

    def test_2_auth_and_roles(self):
        # HOD Login
        res = self.client.post('/api/auth/login', json={
            'email': 'hod.aiml@becbgk.edu',
            'password': 'Password123'
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        token = data['token']
        headers = {'Authorization': f'Bearer {token}'}

        # HOD Command Center Test
        res = self.client.get('/api/hod/command-center', headers=headers)
        self.assertEqual(res.status_code, 200, f"Error payload: {res.get_json()}")
        cmd_data = res.get_json()
        self.assertGreaterEqual(cmd_data['metrics']['total_faculty'], 1)
        self.assertEqual(
            self.client.get('/api/hod/global-search?q=2BA22AI042', headers=headers).status_code,
            200
        )

        # Student Login Test
        res = self.client.post('/api/auth/login', json={
            'email': '2ba22ai042@becbgk.edu',
            'password': 'Password123'
        })
        self.assertEqual(res.status_code, 200)
        std_token = res.get_json()['token']
        std_headers = {'Authorization': f'Bearer {std_token}'}
        self.assertEqual(
            self.client.get('/api/hod/global-search?q=2BA22AI055', headers=std_headers).status_code,
            403
        )

        # Student Profile Test
        res = self.client.get('/api/student/profile', headers=std_headers)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()['profile']['usn'], '2BA22AI042')
        self.assertIn('sgpa_trend', res.get_json()['analytics'])
        own_pdf = self.client.get(
            f"/api/pdf/student-report/{res.get_json()['profile']['id']}",
            headers=std_headers
        )
        self.assertEqual(own_pdf.status_code, 200)
        with self.app.app_context():
            other_student_id = StudentProfile.query.filter(
                StudentProfile.usn != '2BA22AI042'
            ).first().id
        self.assertEqual(
            self.client.get(
                f'/api/pdf/student-report/{other_student_id}',
                headers=std_headers
            ).status_code,
            403
        )

    def test_3_live_department_snapshot_reports_and_permissions(self):
        hod_login = self.client.post('/api/auth/login', json={
            'email': 'hod.aiml@becbgk.edu',
            'password': 'Password123'
        })
        hod_headers = {'Authorization': f"Bearer {hod_login.get_json()['token']}"}

        first = self.client.get('/api/hod/command-center', headers=hod_headers).get_json()
        self.assertEqual(first['synchronization']['status'], 'live')
        self.assertTrue(first['synchronization']['last_synchronized_at'])
        self.assertTrue(first['analytics']['semester_performance'])

        with self.app.app_context():
            student = StudentProfile.query.first()
            student.attendance_pct = 1.0
            from backend.models import db
            db.session.commit()

        updated = self.client.get('/api/hod/command-center', headers=hod_headers).get_json()
        self.assertGreater(updated['analytics']['attendance_distribution'][0]['count'],
                           first['analytics']['attendance_distribution'][0]['count'])

        report = self.client.post('/api/ai/department-report', headers=hod_headers).get_json()
        self.assertEqual(
            report['report']['actual_statistics']['total_students'],
            updated['metrics']['total_students']
        )
        self.assertEqual(
            report['report']['actual_statistics']['placement_pct'],
            updated['metrics']['placement_pct']
        )
        self.assertTrue(report['report']['synchronization']['last_synchronized_at'])
        self.assertEqual(
            self.client.get('/api/pdf/department-report').status_code,
            401
        )
        department_pdf = self.client.get('/api/pdf/department-report', headers=hod_headers)
        self.assertEqual(department_pdf.status_code, 200)
        self.assertEqual(department_pdf.mimetype, 'application/pdf')
        self.assertIn(b'%PDF', department_pdf.data[:8])

        assistant = self.client.post(
            '/api/ai/assistant',
            headers=hod_headers,
            json={'question': 'What is the department placement percentage?'}
        )
        self.assertEqual(assistant.status_code, 200)
        self.assertEqual(
            assistant.get_json()['verified_data']['placement_rate_pct'],
            updated['metrics']['placement_pct']
        )

        student_login = self.client.post('/api/auth/login', json={
            'email': '2ba22ai042@becbgk.edu',
            'password': 'Password123'
        })
        student_headers = {'Authorization': f"Bearer {student_login.get_json()['token']}"}
        self.assertEqual(
            self.client.get('/api/hod/command-center', headers=student_headers).status_code,
            403
        )
        self.assertEqual(
            self.client.get('/api/pdf/department-report', headers=student_headers).status_code,
            403
        )
        self.assertEqual(
            self.client.post('/api/ai/assistant', headers=student_headers, json={
                'question': 'How many students are in the department?'
            }).status_code,
            403
        )

    def test_4_private_placement_analytics_filters_status_and_exports(self):
        self.assertEqual(
            self.client.get('/api/hod/placement-analytics').status_code,
            401
        )
        hod_login = self.client.post('/api/auth/login', json={
            'email': 'hod.aiml@becbgk.edu',
            'password': 'Password123'
        })
        hod_headers = {'Authorization': f"Bearer {hod_login.get_json()['token']}"}

        all_records = self.client.get('/api/hod/placement-analytics', headers=hod_headers)
        self.assertEqual(all_records.status_code, 200)
        all_data = all_records.get_json()
        self.assertEqual(all_data['summary']['total_records'], 40)
        self.assertEqual(all_data['summary']['average_package_lpa'], 4.54)
        self.assertIn('candidate', all_data['records'][0])

        filtered = self.client.get(
            '/api/hod/placement-analytics?batch=2025&q=Infosys',
            headers=hod_headers
        ).get_json()
        self.assertEqual(filtered['summary']['total_records'], 1)
        self.assertEqual(filtered['records'][0]['candidate'], 'Mohanrao Kulkarni')
        self.assertEqual(filtered['records'][0]['verification_status'], 'Unverified')
        mohan_outcome_id = filtered['records'][0]['outcome_id']

        student_login = self.client.post('/api/auth/login', json={
            'email': '2ba22ai042@becbgk.edu',
            'password': 'Password123'
        })
        student_headers = {'Authorization': f"Bearer {student_login.get_json()['token']}"}
        self.assertEqual(
            self.client.get('/api/hod/placement-analytics', headers=student_headers).status_code,
            403
        )

        status_response = self.client.patch(
            f'/api/hod/placement-outcomes/{mohan_outcome_id}/status',
            headers=hod_headers,
            json={'status': 'Accepted'}
        )
        self.assertEqual(status_response.status_code, 200)
        updated_record = self.client.get(
            '/api/hod/placement-analytics?batch=2025&q=Infosys',
            headers=hod_headers
        ).get_json()['records'][0]
        self.assertEqual(updated_record['status'], 'Accepted')
        self.assertEqual(
            self.client.patch(
                f'/api/hod/placement-outcomes/{mohan_outcome_id}/status',
                headers=hod_headers,
                json={'status': 'Invalid'}
            ).status_code,
            400
        )

        verification_response = self.client.patch(
            f'/api/hod/placement-outcomes/{mohan_outcome_id}/verification',
            headers=hod_headers,
            json={'verification_status': 'Verified'}
        )
        self.assertEqual(verification_response.status_code, 200)
        verified_records = self.client.get(
            '/api/hod/placement-analytics?verification_status=Verified',
            headers=hod_headers
        ).get_json()
        self.assertEqual(verified_records['summary']['verified_records'], 1)
        self.assertEqual(verified_records['records'][0]['candidate'], 'Mohanrao Kulkarni')
        self.assertEqual(
            self.client.patch(
                f'/api/hod/placement-outcomes/{mohan_outcome_id}/verification',
                headers=hod_headers,
                json={'verification_status': 'Unknown'}
            ).status_code,
            400
        )

        csv_export = self.client.get('/api/hod/placement-analytics.csv?batch=2025', headers=hod_headers)
        self.assertEqual(csv_export.status_code, 200)
        self.assertIn(b'Mohanrao Kulkarni', csv_export.data)
        self.assertIn(b'Offer verification', csv_export.data)
        pdf_export = self.client.get('/api/hod/placement-analytics.pdf?batch=2025', headers=hod_headers)
        self.assertEqual(pdf_export.status_code, 200)
        self.assertEqual(pdf_export.mimetype, 'application/pdf')
        self.assertIn(b'%PDF', pdf_export.data[:8])

    def test_5_project_showcase_requires_opt_in_and_staff_approval(self):
        student_headers = self.login_headers('2ba22ai042@becbgk.edu')
        profile = self.client.get('/api/student/profile', headers=student_headers).get_json()
        project = next(
            item for item in profile['projects']
            if item['verification_status'] == 'Approved'
        )

        request = self.client.post('/api/campus/showcase', headers=student_headers, json={
            'project_id': project['id'],
            'show_author': False,
        })
        self.assertEqual(request.status_code, 201)
        self.assertNotIn(project['id'], [
            item['id'] for item in self.client.get('/api/campus/showcase').get_json()['data']
        ])
        self.assertEqual(
            self.client.post('/api/campus/showcase', headers=student_headers, json={
                'project_id': project['id'],
                'show_author': False,
            }).status_code,
            409
        )

        hod_headers = self.login_headers('hod.aiml@becbgk.edu')
        review_request = next(
            item for item in self.client.get(
                '/api/campus/showcase/requests', headers=hod_headers
            ).get_json()['data']
            if item['project_id'] == project['id']
        )
        approved = self.client.patch(
            f"/api/campus/showcase/requests/{review_request['id']}",
            headers=hod_headers,
            json={'status': 'Approved'},
        )
        self.assertEqual(approved.status_code, 200)
        public_item = next(
            item for item in self.client.get('/api/campus/showcase').get_json()['data']
            if item['id'] == project['id']
        )
        self.assertNotIn('author', public_item)
        self.assertNotIn('usn', public_item)
        self.assertNotIn('student_profile_id', public_item)

    def test_6_event_opportunity_registration_and_private_support(self):
        student_headers = self.login_headers('2ba22ai042@becbgk.edu')
        with self.app.app_context():
            event_record = Event.query.first()
            event_record.event_date = (date.today() + timedelta(days=2)).isoformat()
            db.session.commit()
        event = self.client.get('/api/campus/events').get_json()['data'][0]
        self.assertNotIn('student_coordinator', event)
        self.assertEqual(
            self.client.post(
                f"/api/campus/events/{event['id']}/register",
                headers=student_headers,
                json={},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                f"/api/campus/events/{event['id']}/register",
                headers=student_headers,
                json={},
            ).status_code,
            409,
        )

        hod_headers = self.login_headers('hod.aiml@becbgk.edu')
        invalid_url = self.client.post('/api/campus/opportunities', headers=hod_headers, json={
            'title': 'Invalid-link opportunity',
            'organization': 'Test Organization',
            'category': 'Internship',
            'description': 'Reject malformed URLs with a clear validation response.',
            'application_url': 'http://[',
        })
        self.assertEqual(invalid_url.status_code, 400)
        opportunity = self.client.post('/api/campus/opportunities', headers=hod_headers, json={
            'title': 'Test placement opportunity',
            'organization': 'Test Organization',
            'category': 'Internship',
            'description': 'A test opportunity.',
            'deadline': (date.today() + timedelta(days=4)).isoformat(),
        })
        self.assertEqual(opportunity.status_code, 201)
        opportunity_id = opportunity.get_json()['opportunity']['id']
        self.assertEqual(
            self.client.post(
                f'/api/campus/opportunities/{opportunity_id}/apply',
                headers=student_headers,
                json={},
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                f'/api/campus/opportunities/{opportunity_id}/apply',
                headers=student_headers,
                json={},
            ).status_code,
            409,
        )

        ticket = self.client.post('/api/campus/support/tickets', headers=student_headers, json={
            'category': 'Academic',
            'subject': 'Private test request',
            'description': 'Do not expose this to other students.',
        })
        self.assertEqual(ticket.status_code, 201)
        other_student = self.login_headers('2ba22ai055@becbgk.edu')
        self.assertEqual(
            self.client.get('/api/campus/support/tickets', headers=other_student).get_json()['data'],
            [],
        )
        staff_tickets = self.client.get('/api/campus/support/tickets', headers=hod_headers)
        self.assertEqual(staff_tickets.status_code, 200)
        self.assertIn(
            'Private test request',
            [item['subject'] for item in staff_tickets.get_json()['data']],
        )

    def test_7_lab_booking_overlap_and_reviewed_course_attainment(self):
        hod_headers = self.login_headers('hod.aiml@becbgk.edu')
        student_headers = self.login_headers('2ba22ai042@becbgk.edu')
        other_student = self.login_headers('2ba22ai055@becbgk.edu')
        resource = self.client.post('/api/campus/labs/resources', headers=hod_headers, json={
            'name': 'Test booking lab',
            'location': 'Test building',
            'capacity': 20,
        })
        self.assertEqual(resource.status_code, 201)
        resource_id = resource.get_json()['id']
        start = (datetime.utcnow() + timedelta(days=3)).replace(
            minute=0, second=0, microsecond=0
        )
        booking_body = {
            'resource_id': resource_id,
            'starts_at': start.isoformat() + 'Z',
            'ends_at': (start + timedelta(hours=1)).isoformat() + 'Z',
            'purpose': 'Course project work',
        }
        booking = self.client.post(
            '/api/campus/labs/bookings',
            headers=student_headers,
            json=booking_body,
        )
        self.assertEqual(booking.status_code, 201)
        self.assertEqual(
            self.client.post(
                '/api/campus/labs/bookings',
                headers=other_student,
                json=booking_body,
            ).status_code,
            409,
        )
        booking_id = booking.get_json()['booking']['id']
        self.assertEqual(
            self.client.patch(
                f'/api/campus/labs/bookings/{booking_id}',
                headers=hod_headers,
                json={'status': 'Approved'},
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.post(
                '/api/campus/labs/bookings',
                headers=other_student,
                json=booking_body,
            ).status_code,
            409,
        )

        course = self.client.post('/api/campus/outcomes/courses', headers=hod_headers, json={
            'code': 'AIML_TEST_101',
            'title': 'Test Machine Learning',
            'semester': 5,
            'outcomes': [{
                'code': 'CO1',
                'description': 'Apply a supervised learning workflow.',
                'program_outcomes': ['PO1', 'PO2'],
            }],
        })
        self.assertEqual(course.status_code, 201)
        outcome_id = course.get_json()['course']['outcomes'][0]['id']
        faculty_headers = self.login_headers('vishwanath.aiml@becbgk.edu')
        attainment = self.client.post('/api/campus/outcomes/attainment', headers=faculty_headers, json={
            'course_outcome_id': outcome_id,
            'academic_term': '2025-26',
            'attainment_percent': 82,
        })
        self.assertEqual(attainment.status_code, 201)
        course_data = next(
            item for item in self.client.get('/api/campus/outcomes').get_json()['courses']
            if item['code'] == 'AIML_TEST_101'
        )
        self.assertEqual(course_data['outcomes'][0]['attainments'], [])
        pending = self.client.get('/api/campus/outcomes/attainment/pending', headers=hod_headers)
        self.assertEqual(pending.status_code, 200)
        attainment_id = next(
            item['id'] for item in pending.get_json()['data']
            if item['course_code'] == 'AIML_TEST_101'
        )
        self.assertEqual(
            self.client.patch(
                f'/api/campus/outcomes/attainment/{attainment_id}/review',
                headers=hod_headers,
                json={'status': 'Approved'},
            ).status_code,
            200,
        )
        course_data = next(
            item for item in self.client.get('/api/campus/outcomes').get_json()['courses']
            if item['code'] == 'AIML_TEST_101'
        )
        self.assertEqual(course_data['outcomes'][0]['attainments'][0]['attainment_percent'], 82)

    def test_8_alumni_mentorship_requires_opt_in_and_approval(self):
        alumni_headers = self.login_headers('aditya.alumni@becbgk.edu')
        student_headers = self.login_headers('2ba22ai042@becbgk.edu')
        profile = self.client.post('/api/campus/mentorship/profile', headers=alumni_headers, json={
            'bio': 'Available to discuss applied machine learning.',
            'expertise': 'Machine learning, cloud',
            'capacity': 2,
            'opted_in': True,
            'is_accepting_requests': True,
        })
        self.assertEqual(profile.status_code, 201)
        self.assertEqual(self.client.get(
            '/api/campus/mentorship/mentors', headers=student_headers
        ).get_json()['data'], [])

        with self.app.app_context():
            mentor_id = AlumniMentorProfile.query.one().id
        hod_headers = self.login_headers('hod.aiml@becbgk.edu')
        self.assertEqual(
            self.client.patch(
                f'/api/campus/mentorship/profiles/{mentor_id}/review',
                headers=hod_headers,
                json={'status': 'Approved'},
            ).status_code,
            200,
        )
        mentor = self.client.get(
            '/api/campus/mentorship/mentors', headers=student_headers
        ).get_json()['data'][0]
        self.assertNotIn('email', mentor)
        self.assertNotIn('usn', mentor)
        self.assertNotIn('proof_url', mentor)

        request_response = self.client.post(
            '/api/campus/mentorship/requests',
            headers=student_headers,
            json={
                'mentor_id': mentor_id,
                'topic': 'Model deployment',
                'message': 'Could we discuss deployment pathways?',
            },
        )
        self.assertEqual(request_response.status_code, 201)
        incoming = self.client.get(
            '/api/campus/mentorship/requests', headers=alumni_headers
        ).get_json()['data']
        self.assertEqual(incoming[0]['status'], 'Pending')
        self.assertNotIn('email', incoming[0])
        self.assertNotIn('usn', incoming[0])
        self.assertEqual(
            self.client.post(
                '/api/campus/mentorship/requests',
                headers=student_headers,
                json={
                    'mentor_id': mentor_id,
                    'topic': 'Model deployment',
                    'message': 'A duplicate active request.',
                },
            ).status_code,
            409,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/campus/mentorship/requests/{incoming[0]['id']}",
                headers=alumni_headers,
                json={'status': 'Accepted', 'response': 'Happy to meet.'},
            ).status_code,
            200,
        )
        withdrawn = self.client.post(
            '/api/campus/mentorship/profile',
            headers=alumni_headers,
            json={'opted_in': False, 'is_accepting_requests': False},
        )
        self.assertEqual(withdrawn.status_code, 200)
        self.assertEqual(withdrawn.get_json()['status'], 'Withdrawn')
        self.assertEqual(
            self.client.get('/api/campus/mentorship/mentors', headers=student_headers)
            .get_json()['data'],
            [],
        )

    def test_9_inactive_users_cannot_use_role_protected_routes(self):
        hod_headers = self.login_headers('hod.aiml@becbgk.edu')
        with self.app.app_context():
            user = User.query.filter_by(email='hod.aiml@becbgk.edu').one()
            user.is_active = False
            db.session.commit()
        try:
            response = self.client.get('/api/campus/support/tickets', headers=hod_headers)
            self.assertEqual(response.status_code, 403)
            self.assertEqual(response.get_json()['error'], 'Account is deactivated.')
        finally:
            with self.app.app_context():
                user = User.query.filter_by(email='hod.aiml@becbgk.edu').one()
                user.is_active = True
                db.session.commit()
        public_response = self.client.get('/api/public/faculty')
        self.assertEqual(public_response.headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(public_response.headers['X-Frame-Options'], 'DENY')
        missing_api = self.client.get('/api/campus/not-a-route')
        self.assertEqual(missing_api.status_code, 404)
        self.assertEqual(missing_api.get_json()['error'], 'API endpoint not found.')

    def test_registration_rejects_self_assigned_staff_roles(self):
        for role in ('Faculty', 'HOD', 'AIML Association Coordinator'):
            response = self.client.post('/api/auth/register', json={
                'full_name': 'Self Assigned Staff',
                'email': f'self-assigned-{role.lower().replace(" ", "-")}@example.com',
                'password': 'Password123',
                'role': role,
            })
            self.assertEqual(response.status_code, 403, response.get_json())
            self.assertNotIn('token', response.get_json())

    def test_development_login_does_not_apply_timed_lockout(self):
        for _ in range(5):
            response = self.client.post('/api/auth/login', json={
                'email': '2ba22ai042@becbgk.edu',
                'password': 'incorrect-password',
            })
            self.assertEqual(response.status_code, 401)
        successful_login = self.client.post('/api/auth/login', json={
            'email': '2ba22ai042@becbgk.edu',
            'password': 'Password123',
        })
        self.assertEqual(successful_login.status_code, 200, successful_login.get_json())

    def test_password_reset_emails_one_time_code_without_returning_it(self):
        from unittest.mock import patch

        original_username = self.app.config.get('MAIL_USERNAME')
        original_password = self.app.config.get('MAIL_PASSWORD')
        self.app.config['MAIL_USERNAME'] = ''
        self.app.config['MAIL_PASSWORD'] = ''
        unconfigured = self.client.post('/api/auth/forgot-password/request', json={
            'email': 'hod.aiml@becbgk.edu',
        })
        self.assertEqual(unconfigured.status_code, 503)
        self.assertIn('.env', unconfigured.get_json()['error'])
        self.app.config['MAIL_USERNAME'] = 'test-sender@example.com'
        self.app.config['MAIL_PASSWORD'] = 'test-mail-password'
        try:
            with patch('backend.routes.auth_routes.send_password_reset_email') as send_email:
                send_email.side_effect = lambda recipient, code: captured_codes.append(code)
                captured_codes = []
                response = self.client.post('/api/auth/forgot-password/request', json={
                    'email': 'hod.aiml@becbgk.edu',
                })
                self.assertEqual(response.status_code, 202)
                self.assertNotIn('otp', response.get_json())
                send_email.assert_called_once()
                code = captured_codes[0]
                self.assertRegex(code, r'^\d{6}$')

            with self.app.app_context():
                user = User.query.filter_by(email='hod.aiml@becbgk.edu').one()
                self.assertIsNone(user.reset_code)
                self.assertIsNotNone(user.reset_code_hash)
                self.assertNotEqual(user.reset_code_hash, code)

            wrong_code = self.client.post('/api/auth/forgot-password/reset', json={
                'email': 'hod.aiml@becbgk.edu',
                'otp': '000000' if code != '000000' else '000001',
                'new_password': 'NewPassword123',
            })
            self.assertEqual(wrong_code.status_code, 400)

            reset_response = self.client.post('/api/auth/forgot-password/reset', json={
                'email': 'hod.aiml@becbgk.edu',
                'otp': code,
                'new_password': 'NewPassword123',
            })
            self.assertEqual(reset_response.status_code, 200, reset_response.get_json())
            self.assertEqual(
                self.client.post('/api/auth/login', json={
                    'email': 'hod.aiml@becbgk.edu',
                    'password': 'NewPassword123',
                }).status_code,
                200,
            )
            with self.app.app_context():
                user = User.query.filter_by(email='hod.aiml@becbgk.edu').one()
                self.assertIsNone(user.reset_code_hash)

            with patch('backend.routes.auth_routes.send_password_reset_email') as send_email:
                send_email.side_effect = lambda recipient, code: captured_codes.append(code)
                self.client.post('/api/auth/forgot-password/request', json={
                    'email': '2ba22ai042@becbgk.edu',
                })
                limited_code = captured_codes[-1]
                incorrect_code = '000000' if limited_code != '000000' else '000001'
                for attempt in range(5):
                    response = self.client.post('/api/auth/forgot-password/reset', json={
                        'email': '2ba22ai042@becbgk.edu',
                        'otp': incorrect_code,
                        'new_password': 'NewPassword123',
                    })
                    self.assertEqual(response.status_code, 429 if attempt == 4 else 400)
                locked_out = self.client.post('/api/auth/forgot-password/reset', json={
                    'email': '2ba22ai042@becbgk.edu',
                    'otp': limited_code,
                    'new_password': 'NewPassword123',
                })
                self.assertEqual(locked_out.status_code, 400)
        finally:
            self.app.config['MAIL_USERNAME'] = original_username
            self.app.config['MAIL_PASSWORD'] = original_password

    def test_10_sqlite_backup_creates_a_readable_copy(self):
        import os
        import sqlite3
        import tempfile
        from flask import Flask
        from backend.backup_database import backup_sqlite_database

        with tempfile.TemporaryDirectory() as temp_dir:
            source_path = os.path.join(temp_dir, 'source.sqlite3')
            connection = sqlite3.connect(source_path)
            connection.execute('CREATE TABLE backup_check (value TEXT)')
            connection.execute("INSERT INTO backup_check (value) VALUES ('preserved')")
            connection.commit()
            connection.close()

            app = Flask('backup-test')
            app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + source_path.replace('\\', '/')
            app.config['BACKUP_FOLDER'] = os.path.join(temp_dir, 'backups')
            backup_path = backup_sqlite_database(app)

            self.assertTrue(os.path.isfile(backup_path))
            backup = sqlite3.connect(backup_path)
            value = backup.execute('SELECT value FROM backup_check').fetchone()[0]
            backup.close()
            self.assertEqual(value, 'preserved')

    def test_11_production_mode_requires_explicit_database_and_secrets(self):
        with self.assertRaisesRegex(RuntimeError, 'DATABASE_URL'):
            create_app({
                'APP_ENV': 'production',
                'DATABASE_URL': None,
                'SECRET_KEY': '',
                'JWT_SECRET_KEY': '',
            })
        with self.assertRaisesRegex(RuntimeError, 'SECRET_KEY'):
            create_app({
                'APP_ENV': 'production',
                'DATABASE_URL': 'sqlite:///:memory:',
                'SECRET_KEY': '',
                'JWT_SECRET_KEY': '',
            })
        with self.assertRaisesRegex(RuntimeError, 'wildcard'):
            create_app({
                'APP_ENV': 'production',
                'DATABASE_URL': 'sqlite:///:memory:',
                'SECRET_KEY': 's' * 40,
                'JWT_SECRET_KEY': 'j' * 40,
                'CORS_ORIGINS': ['*'],
            })

    def test_12_alumni_personal_data_is_not_public_or_cross_user(self):
        self.assertEqual(self.client.get('/api/alumni/list').status_code, 401)
        student_headers = self.login_headers('2ba22ai042@becbgk.edu')
        self.assertEqual(
            self.client.get('/api/alumni/list', headers=student_headers).status_code,
            403,
        )

        alumni_headers = self.login_headers('aditya.alumni@becbgk.edu')
        with self.app.app_context():
            own_profile = AlumniProfile.query.filter_by(
                user_id=User.query.filter_by(email='aditya.alumni@becbgk.edu').one().id
            ).one()
            own_id = own_profile.id
            other_profile = AlumniProfile.query.filter(AlumniProfile.id != own_profile.id).first()
            other_id = other_profile.id if other_profile else own_id + 100
        self.assertEqual(
            self.client.get(
                f'/api/alumni/profile?alumni_id={own_id}',
                headers=alumni_headers,
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.get(
                f'/api/alumni/profile?alumni_id={other_id}',
                headers=alumni_headers,
            ).status_code,
            403,
        )
        hod_headers = self.login_headers('hod.aiml@becbgk.edu')
        self.assertEqual(
            self.client.get('/api/alumni/list', headers=hod_headers).status_code,
            200,
        )

if __name__ == '__main__':
    unittest.main()
