import json
from datetime import datetime
from backend.app import create_app
from backend.models import (
    db, User, UserRole, StudentProfile, FacultyProfile, AlumniProfile,
    StudentSkill, Project, Internship, Certification, Achievement,
    Placement, Event, OnlineClass, Notification, NotificationRecipient,
    Document, AuditLog, VerificationStatus
)
from backend.auth import hash_password

def run_seed(app=None):
    if not app:
        app = create_app()
    with app.app_context():
        print("Clearing database tables...")
        db.drop_all()
        db.create_all()
        
        pwd = hash_password('Password123')
        
        print("Seeding Official BEC AIML Users & Profiles...")

        admin_user = User(
            email='admin.aiml@becbgk.edu',
            password_hash=pwd,
            full_name='AIML Digital Twin Administrator',
            role=UserRole.ADMIN,
            is_active=True,
        )
        db.session.add(admin_user)
        
        # 1. HOD User - Dr. Bharati M. Reshmi (Associate Professor & Head)
        hod_user = User(
            email='hod.aiml@becbgk.edu',
            password_hash=pwd,
            full_name='Dr. Bharati M. Reshmi',
            role=UserRole.HOD,
            is_active=True
        )
        db.session.add(hod_user)
        db.session.flush()
        
        hod_profile = FacultyProfile(
            user_id=hod_user.id,
            employee_id='BEC-AIML-HOD01',
            designation='Associate Professor & Head',
            department='Artificial Intelligence & Machine Learning',
            official_email='hod.aiml@becbgk.edu',
            phone='+91 94481 12345',
            photo_url='https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
            qualification='Ph.D. in Computer Science & Engineering',
            specialization='Machine Learning, Deep Learning, Image Processing & Pattern Recognition',
            experience_years=22,
            subjects_handled_json=json.dumps(['Machine Learning', 'Deep Learning Architectures', 'Pattern Recognition']),
            academic_responsibilities='Head of Department, Chairperson Board of Studies (BoS), Academic Council Member',
            mentoring_responsibilities='Chief Mentor - Final Year Projects & Department Research Committee',
            research_interests='Deep Neural Networks, Medical Image Analytics, Edge AI',
            publications_json=json.dumps([
                {'title': 'Deep Convolutional Networks for Agricultural Crop Disease Detection', 'journal': 'IEEE Transactions on AI', 'year': 2025},
                {'title': 'Generative AI Models in Medical Imaging: A Comprehensive Survey', 'journal': 'Springer Neural Computing', 'year': 2024}
            ]),
            patents_json=json.dumps([
                {'title': 'Smart Edge-AI Vision Device for Precision Agriculture', 'number': 'IN20254100987', 'year': 2025}
            ]),
            verification_status=VerificationStatus.APPROVED,
            completion_pct=100
        )
        db.session.add(hod_profile)
        
        # 2. Faculty Member 2 - Dr. Vishwanath C. Kagawade (Associate Professor)
        f1_user = User(
            email='vishwanath.aiml@becbgk.edu',
            password_hash=pwd,
            full_name='Dr. Vishwanath C. Kagawade',
            role=UserRole.FACULTY,
            is_active=True
        )
        db.session.add(f1_user)
        db.session.flush()
        
        f1_profile = FacultyProfile(
            user_id=f1_user.id,
            employee_id='BEC-AIML-F02',
            designation='Associate Professor',
            department='Artificial Intelligence & Machine Learning',
            official_email='vishwanath.aiml@becbgk.edu',
            phone='+91 98452 67890',
            photo_url='https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
            qualification='Ph.D.',
            specialization='Computer Vision, Video Analytics, IoT Frameworks',
            experience_years=16,
            subjects_handled_json=json.dumps(['Computer Vision & Video Analytics', 'IoT Frameworks', 'Parallel Computing']),
            academic_responsibilities='Principal Investigator (PI) - City Union Bank CSR Research Grant (₹20 Lakhs)',
            mentoring_responsibilities='Mentor for 7th Semester Research & Major Projects',
            research_interests='Heterogeneous Cluster-Based Parallel and Accelerated Algorithms for Video Analytics',
            publications_json=json.dumps([
                {'title': 'Accelerated Video Analytics in Edge IoT Systems', 'journal': 'IEEE Internet of Things Journal', 'year': 2025}
            ]),
            verification_status=VerificationStatus.APPROVED,
            completion_pct=95
        )
        db.session.add(f1_profile)
        
        # 3. Faculty Member 3 - Prof. Jayasheela D. Kallaganiger
        f2_user = User(
            email='jayasheela.aiml@becbgk.edu',
            password_hash=pwd,
            full_name='Jayasheela D. Kallaganiger',
            role=UserRole.FACULTY,
            is_active=True
        )
        db.session.add(f2_user)
        db.session.flush()
        
        f2_profile = FacultyProfile(
            user_id=f2_user.id,
            employee_id='BEC-AIML-F03',
            designation='Assistant Professor',
            department='Artificial Intelligence & Machine Learning',
            official_email='jayasheela.aiml@becbgk.edu',
            qualification='M.Tech (Ph.D Pursuing)',
            specialization='Deep Learning, Data Analytics',
            experience_years=10,
            subjects_handled_json=json.dumps(['Data Science & Mining', 'Python Programming for AI']),
            verification_status=VerificationStatus.APPROVED,
            completion_pct=90
        )
        db.session.add(f2_profile)

        # 4. Additional Official Faculty Profiles
        other_faculties = [
            ('Lakshmi P. Kolur', 'lakshmi.aiml@becbgk.edu', 'Assistant Professor', 'Natural Language Processing & Speech Processing'),
            ('Anita G. Kori', 'anita.aiml@becbgk.edu', 'Assistant Professor', 'Machine Learning, Cloud Infrastructure'),
            ('Laxmi M. Muttappanavar', 'laxmi.aiml@becbgk.edu', 'Assistant Professor', 'Web Technologies, Data Engineering'),
            ('Ashok S. Patil', 'ashok.aiml@becbgk.edu', 'Assistant Professor', 'Neural Networks, Cyber Security in AI'),
            ('Brahmanand Reddy', 'brahmanand.aiml@becbgk.edu', 'Assistant Professor', 'Big Data Analytics, Embedded AI')
        ]
        
        for idx, (fname, femail, fdesig, fspec) in enumerate(other_faculties, start=4):
            u = User(email=femail, password_hash=pwd, full_name=fname, role=UserRole.FACULTY, is_active=True)
            db.session.add(u)
            db.session.flush()
            prof = FacultyProfile(
                user_id=u.id,
                employee_id=f'BEC-AIML-F0{idx}',
                designation=fdesig,
                department='Artificial Intelligence & Machine Learning',
                official_email=femail,
                qualification='M.Tech',
                specialization=fspec,
                experience_years=8 + idx,
                verification_status=VerificationStatus.APPROVED,
                completion_pct=90
            )
            db.session.add(prof)

        # 5. Student 1 - Top Placement Achiever (Mr. Suryaditya - Palo Alto Networks ₹37 LPA)
        s1_user = User(
            email='2ba22ai055@becbgk.edu',
            password_hash=pwd,
            full_name='Mr. Suryaditya',
            role=UserRole.STUDENT,
            is_active=True
        )
        db.session.add(s1_user)
        db.session.flush()
        
        s1_profile = StudentProfile(
            user_id=s1_user.id,
            usn='2BA22AI055',
            semester=7,
            section='A',
            college_email='2BA22AI055@becbgk.edu',
            phone='+91 91234 56789',
            photo_url='https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=300&q=80',
            cgpa=9.25,
            sgpa_json=json.dumps({'Sem 1': 9.0, 'Sem 2': 9.2, 'Sem 3': 9.4, 'Sem 4': 9.3, 'Sem 5': 9.5, 'Sem 6': 9.6}),
            attendance_pct=96.0,
            bio='Software Engineer at Palo Alto Networks. Enthusiastic AI & Cloud Security Researcher.',
            verification_status=VerificationStatus.APPROVED,
            completion_pct=95
        )
        db.session.add(s1_profile)
        db.session.flush()
        
        db.session.add(StudentSkill(student_profile_id=s1_profile.id, skill_name='Python / C++', category='Programming', proficiency_level='Expert'))
        db.session.add(StudentSkill(student_profile_id=s1_profile.id, skill_name='Cloud & Network Security', category='Cloud', proficiency_level='Advanced'))
        db.session.add(StudentSkill(student_profile_id=s1_profile.id, skill_name='Deep Learning', category='AI/ML', proficiency_level='Advanced'))
        
        place1 = Placement(
            student_profile_id=s1_profile.id,
            batch='2022-2026',
            company_name='Palo Alto Networks',
            job_role='Software Engineer',
            package_lpa=37.0,
            placement_year=2026,
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(place1)

        # 6. Student 2 - High Performer (Rahul Sharma)
        s2_user = User(
            email='2ba22ai042@becbgk.edu',
            password_hash=pwd,
            full_name='Rahul Sharma',
            role=UserRole.STUDENT,
            is_active=True
        )
        db.session.add(s2_user)
        db.session.flush()
        
        s2_profile = StudentProfile(
            user_id=s2_user.id,
            usn='2BA22AI042',
            semester=7,
            section='A',
            college_email='2BA22AI042@becbgk.edu',
            phone='+91 98450 11223',
            photo_url='https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
            cgpa=8.92,
            sgpa_json=json.dumps({'Sem 1': 8.5, 'Sem 2': 8.8, 'Sem 3': 9.0, 'Sem 4': 8.9, 'Sem 5': 9.1, 'Sem 6': 9.2}),
            attendance_pct=92.5,
            bio='Enthusiastic AI researcher focused on Computer Vision & Autonomous Systems.',
            verification_status=VerificationStatus.APPROVED,
            completion_pct=92
        )
        db.session.add(s2_profile)
        db.session.flush()
        
        db.session.add(StudentSkill(student_profile_id=s2_profile.id, skill_name='Python', category='Programming', proficiency_level='Expert'))
        db.session.add(StudentSkill(student_profile_id=s2_profile.id, skill_name='Generative AI', category='AI/ML', proficiency_level='Advanced'))
        
        proj1 = Project(
            student_profile_id=s2_profile.id,
            title='AI-Powered Vision Diagnostic Assistant',
            description='Built an end-to-end multimodal AI application utilizing Vision Transformers to analyze medical imaging.',
            technologies='Python, PyTorch, FastAPI, Docker',
            github_url='https://github.com/rahul-bec/ai-vision-diagnostic',
            team_members='Rahul Sharma, Priya Kulkarni',
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(proj1)
        
        place2 = Placement(
            student_profile_id=s2_profile.id,
            batch='2022-2026',
            company_name='Bosch Global Software',
            job_role='AI & Robotics Engineer',
            package_lpa=9.5,
            placement_year=2026,
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(place2)

        # 7. Student 3 - High Performer (Priya Kulkarni)
        s3_user = User(
            email='2ba22ai038@becbgk.edu',
            password_hash=pwd,
            full_name='Priya Kulkarni',
            role=UserRole.STUDENT,
            is_active=True
        )
        db.session.add(s3_user)
        db.session.flush()
        
        s3_profile = StudentProfile(
            user_id=s3_user.id,
            usn='2BA22AI038',
            semester=7,
            section='A',
            college_email='2BA22AI038@becbgk.edu',
            phone='+91 98800 11223',
            photo_url='https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80',
            cgpa=9.15,
            attendance_pct=94.0,
            verification_status=VerificationStatus.APPROVED,
            completion_pct=88
        )
        db.session.add(s3_profile)
        db.session.flush()
        
        place3 = Placement(
            student_profile_id=s3_profile.id,
            batch='2022-2026',
            company_name='Infosys Limited',
            job_role='Specialist Programmer - AI',
            package_lpa=9.5,
            placement_year=2026,
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(place3)

        # 8. Student 4 - Requires Mentoring (Vijay Kumar)
        s4_user = User(
            email='2ba23ai018@becbgk.edu',
            password_hash=pwd,
            full_name='Vijay Kumar',
            role=UserRole.STUDENT,
            is_active=True
        )
        db.session.add(s4_user)
        db.session.flush()
        
        s4_profile = StudentProfile(
            user_id=s4_user.id,
            usn='2BA23AI018',
            semester=5,
            section='B',
            college_email='2BA23AI018@becbgk.edu',
            phone='+91 97411 22334',
            cgpa=6.10,
            attendance_pct=71.5,
            verification_status=VerificationStatus.SUBMITTED,
            completion_pct=45
        )
        db.session.add(s4_profile)

        # 8b. Add Official 7th Semester AIML Provisional List (55 Eligible Students)
        official_7th_sem_students = [
            ("2BA22AI044", "SPURTI DUNDAPPA UMTAR", 7, 5.32, 11, 19),
            ("2BA23AI001", "ABHISHEK SINDAGI", 7, 7.84, 0, 0),
            ("2BA23AI002", "AISHWARYA MALLIKARJUN ANDODAGI", 7, 8.18, 0, 0),
            ("2BA23AI005", "ANAGHA BELAGALI", 7, 8.80, 0, 0),
            ("2BA23AI006", "APPAJI BASAPPA MARANUR", 7, 7.39, 0, 1),
            ("2BA23AI007", "ASHWINI RANGAPPA GIRIYANNAVAR", 7, 7.94, 0, 1),
            ("2BA23AI008", "BALARAJKUMAR MALLIKARJUN RADDY", 7, 6.59, 0, 5),
            ("2BA23AI009", "BASAVARAJ DEVAGIRI", 7, 6.73, 0, 3),
            ("2BA23AI010", "BHAVANA", 7, 7.88, 0, 0),
            ("2BA23AI011", "BHOOMI ASAPUR", 7, 7.12, 0, 1),
            ("2BA23AI014", "CHINMAYI SHRINIVAS MULLUR", 7, 7.54, 0, 0),
            ("2BA23AI015", "DEEPA SIDDAPPA MUTTAGI", 7, 8.21, 0, 0),
            ("2BA23AI016", "DRUVA KITTUR", 7, 8.03, 0, 1),
            ("2BA23AI017", "HOUSABAI BHOSALE", 7, 9.15, 0, 0),
            ("2BA23AI019", "INAYATALLA KURESHI", 7, 7.57, 0, 0),
            ("2BA23AI020", "KEERTANA CHANNAYYA HIREMATH", 7, 7.97, 0, 0),
            ("2BA23AI022", "MEGHANA MOHAN GONDI", 7, 8.44, 0, 0),
            ("2BA23AI023", "NAGESH", 7, 6.55, 0, 2),
            ("2BA23AI024", "NAVEEN S HAVALDAR", 7, 5.89, 0, 8),
            ("2BA23AI025", "NAYAN P HALAGATTI", 7, 6.88, 0, 1),
            ("2BA23AI026", "PALLAVI RAMAPPA KENCHARADDI", 7, 7.01, 0, 1),
            ("2BA23AI027", "PAVAN", 7, 6.53, 0, 2),
            ("2BA23AI029", "PAVANKUMAR MALLIKARJUN YARAGOPPA", 7, 7.05, 0, 1),
            ("2BA23AI030", "POORVI G AMBEKAR", 7, 7.83, 0, 0),
            ("2BA23AI032", "PRAMODINI VENKANAGOUDA GOUDAR", 7, 8.37, 0, 0),
            ("2BA23AI033", "PREETI KATTI", 7, 8.56, 0, 0),
            ("2BA23AI034", "PRIYANKA G", 7, 6.26, 3, 8),
            ("2BA23AI035", "RAHUL KETAN SAVLA", 7, 7.88, 0, 0),
            ("2BA23AI036", "RAKSHIT SHANKARAGOUD PATIL", 7, 6.36, 0, 4),
            ("2BA23AI037", "RANJITA MALLIKARJUN JULPI", 7, 8.81, 0, 0),
            ("2BA23AI038", "SAHANA RAJASHEKHAR NAIKAR", 7, 7.70, 0, 1),
            ("2BA23AI039", "SAHANA SINNUR", 7, 8.30, 0, 0),
            ("2BA23AI040", "SAMARTH PRAVEEN GAVADE", 7, 5.89, 4, 10),
            ("2BA23AI043", "SANDESH JOSHI", 7, 8.07, 0, 0),
            ("2BA23AI045", "SHANKAR BASAPPA DHARWAD", 7, 7.37, 0, 1),
            ("2BA23AI048", "SHIV YOGANAND PAWADASHETTI", 7, 7.67, 0, 1),
            ("2BA23AI049", "SHIVANI R HATTI", 7, 7.80, 0, 2),
            ("2BA23AI050", "SHRADDHA UMAKANT ADAHALLI", 7, 6.98, 0, 3),
            ("2BA23AI051", "SHREYAS CHAVADI", 7, 8.53, 0, 0),
            ("2BA23AI052", "SINCHANA S M", 7, 7.67, 0, 0),
            ("2BA23AI053", "SNEHA SUNIL PATIL", 7, 8.71, 0, 0),
            ("2BA23AI054", "SUNIL SIDDAPPA ANKALI", 7, 5.94, 1, 5),
            ("2BA23AI056", "TUBATASNEEM SHOUKATALI WATCHMAKER", 7, 8.52, 0, 0),
            ("2BA23AI057", "VAISHNAVI", 7, 6.80, 0, 5),
            ("2BA23AI058", "VARSHA UNKI", 7, 8.99, 0, 0),
            ("2BA23AI060", "VIJETA M MYAGERI", 7, 6.14, 0, 12),
            ("2BA23AI061", "VIKAS GURURAJ AMARAPPAGOL", 7, 6.98, 0, 5),
            ("2BA23AI062", "VIKAS NARAGUND", 7, 5.98, 1, 11),
            ("2BA23AI063", "VITTAL SANJEEV YALLUR", 7, 5.46, 13, 15),
            ("2BA24AI400", "BASAMMA", 7, 7.53, 1, 1),
            ("2BA24AI401", "GIRISHGOWDA VENKANAGOWDA PATIL", 7, 7.66, 0, 0),
            ("2BA24AI402", "PRASANNA SANTOSH AILI", 7, 6.06, 0, 1),
            ("2BA24AI403", "RANJITA MADIWALAR", 7, 7.03, 1, 1),
            ("2BA24AI404", "SHIVUKUMAR KANNUR", 7, 6.46, 3, 3),
            ("2BA24AI405", "SOHAIL I H", 7, 8.49, 0, 0)
        ]

        for usn, sname, sem, cgpa, cur_back, hist_back in official_7th_sem_students:
            email = f"{usn.lower()}@becbgk.edu"
            if not User.query.filter_by(email=email).first():
                stu_user = User(
                    email=email,
                    password_hash=pwd,
                    full_name=sname,
                    role=UserRole.STUDENT,
                    is_active=True
                )
                db.session.add(stu_user)
                db.session.flush()

                stu_prof = StudentProfile(
                    user_id=stu_user.id,
                    usn=usn,
                    semester=sem,
                    section='A',
                    college_email=email,
                    cgpa=cgpa,
                    current_backlogs=cur_back,
                    history_of_backlogs=hist_back,
                    attendance_pct=88.5,
                    verification_status=VerificationStatus.APPROVED,
                    completion_pct=85
                )
                db.session.add(stu_prof)

        # 9. Alumni User (Aditya Hegde - Google)
        a1_user = User(
            email='aditya.alumni@becbgk.edu',
            password_hash=pwd,
            full_name='Aditya Hegde',
            role=UserRole.ALUMNI,
            is_active=True
        )
        db.session.add(a1_user)
        db.session.flush()
        
        a1_profile = AlumniProfile(
            user_id=a1_user.id,
            usn='2BA19AI005',
            batch='2019-2023',
            graduation_year=2023,
            current_company='Google Cloud India',
            current_job_role='Machine Learning Engineer',
            industry='Technology / AI Services',
            current_location='Bengaluru, India',
            placement_package=18.5,
            linkedin_url='https://linkedin.com/in/aditya-hegde-aiml',
            github_url='https://github.com/aditya-google-aiml',
            verification_status=VerificationStatus.APPROVED,
            completion_pct=95
        )
        db.session.add(a1_profile)

        # 10. Association Coordinator User
        assoc_user = User(
            email='association.aiml@becbgk.edu',
            password_hash=pwd,
            full_name='AIML Association Coordinator',
            role=UserRole.ASSOCIATION,
            is_active=True
        )
        db.session.add(assoc_user)
        db.session.flush()

        # 11. Official Department Achievements
        ach1 = Achievement(
            user_id=s1_user.id,
            title='Palo Alto Networks Landmark Placement Package (₹37 LPA)',
            category='Placement Excellence',
            date_achieved='2026-03-10',
            event_name='Palo Alto Networks',
            description='Mr. Suryaditya secured a Software Engineer position at Palo Alto Networks with a CTC of ₹37 LPA — the highest placement package of the department.',
            certificate_url='https://pub-11b7012f1df548e482ac3763e2712496.r2.dev/documents/placements/palo-alto-37lpa.pdf',
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(ach1)

        ach2 = Achievement(
            user_id=s2_user.id,
            title='Springer International Conference Publication (ICDTE-2025)',
            category='Research',
            date_achieved='2025-11-20',
            event_name='ICDTE-2025 RVITM Bengaluru',
            description='Students Chinnu Kumbar, Rakshitha Chimmalagi and Aliza Pathan presented "XAI-Driven Glaucoma Detection on Android Devices Using Retinal Fundus Photography" at ICDTE-2025, published in Springer proceedings.',
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(ach2)

        ach3 = Achievement(
            user_id=s2_user.id,
            title='NAIN 2.0 Startup Grant Funding (₹5 Lakhs Each)',
            category='Academic Award',
            date_achieved='2026-01-15',
            event_name='KITS NAIN 2.0 Initiative',
            description='Two student startups — EEPD and SafePrint — received ₹5 lakh seed funding each under the Government of Karnataka NAIN 2.0 initiative.',
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(ach3)

        ach4 = Achievement(
            user_id=f1_user.id,
            title='₹20 Lakh CSR Research Grant from City Union Bank',
            category='Research',
            date_achieved='2025-10-05',
            event_name='City Union Bank Ltd. CSR Grant',
            description='Research grant for "Development of Heterogeneous Cluster-Based Parallel and Accelerated Algorithms for Video Analytics in IoT Framework", led by Dr. Vishwanath C. Kagawade (Principal Investigator).',
            verification_status=VerificationStatus.APPROVED
        )
        db.session.add(ach4)

        # 12. Association Events & Workshops
        ev1 = Event(
            title='National Workshop on Generative AI & LLM Fine-Tuning',
            category='Workshop',
            event_date='2026-08-25',
            time_str='09:30 AM',
            venue='BEC AIML Digital Seminar Hall',
            faculty_coordinator='Dr. Bharati M. Reshmi',
            student_coordinator='Mr. Suryaditya (7th Sem)',
            resource_person='Dr. Arisudan Singh, Lead AI Researcher Microsoft',
            description='Comprehensive 2-day hands-on workshop covering Retrieval-Augmented Generation (RAG), Llama 3 fine-tuning, and vector database integration.',
            objectives='Practical mastery over enterprise GenAI deployment.',
            participant_count=85,
            verification_status=VerificationStatus.APPROVED,
            created_by_user_id=assoc_user.id
        )
        db.session.add(ev1)
        
        ev2 = Event(
            title='Department Hackathon: AI for Smart Cities & Agriculture',
            category='Hackathon',
            event_date='2026-09-02',
            time_str='08:00 AM',
            venue='BEC Central Computing Center',
            faculty_coordinator='Dr. Vishwanath C. Kagawade',
            student_coordinator='Priya Kulkarni',
            resource_person='Industry Mentors from Bosch & TCS',
            description='24-Hour hackathon solving real-world challenges in North Karnataka agriculture and Bagalkote smart municipal governance.',
            participant_count=120,
            verification_status=VerificationStatus.APPROVED,
            created_by_user_id=assoc_user.id
        )
        db.session.add(ev2)
        
        # 13. Online Class
        oc1 = OnlineClass(
            faculty_user_id=hod_user.id,
            faculty_name='Dr. Bharati M. Reshmi',
            subject='Machine Learning & Deep Neural Networks',
            semester=7,
            section='A',
            class_date='2026-09-15',
            class_time='10:00 AM',
            duration_mins=60,
            meeting_url='https://meet.jit.si/BEC-AIML-Sem7A-ML-Lecture1',
            jitsi_room_id='BEC-AIML-Sem7A-ML-Lecture1',
            total_invited=60,
            total_joined=54,
            is_active=True
        )
        db.session.add(oc1)

        # 14. Department Notifications
        n1 = Notification(
            sender_user_id=hod_user.id,
            sender_name='Dr. Bharati M. Reshmi',
            sender_role='HOD',
            target_audience='All Students',
            title='Internal Assessment & Board of Studies (BoS) Approved Scheme Notification',
            message='First Internal Assessment for 3rd, 5th, and 7th Semester AIML students is scheduled from Sept 20 to Sept 25, 2026 as per 8th BoS recommendations.',
            category='Exam Schedule'
        )
        db.session.add(n1)
        db.session.flush()
        
        db.session.add(NotificationRecipient(notification_id=n1.id, user_id=s1_user.id, is_read=True))
        db.session.add(NotificationRecipient(notification_id=n1.id, user_id=s2_user.id, is_read=True))
        db.session.add(NotificationRecipient(notification_id=n1.id, user_id=s4_user.id, is_read=False))

        # Initial Audit Log
        db.session.add(AuditLog(user_name='System', user_role='System', action='Database Seed', resource='System Database', details='Seeded AIML Department Digital Twin database with official BEC Bagalkote records.'))

        db.session.commit()
        print("Database successfully seeded with official BEC Bagalkote AIML department records!")

if __name__ == '__main__':
    run_seed()
