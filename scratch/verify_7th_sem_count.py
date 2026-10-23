from backend.app import create_app
from backend.models import StudentProfile, db
from sqlalchemy import func

app = create_app()
with app.app_context():
    total_students = StudentProfile.query.count()
    sem7_count = StudentProfile.query.filter_by(semester=7).count()
    sem5_count = StudentProfile.query.filter_by(semester=5).count()
    
    print(f"Total AIML Students: {total_students}")
    print(f"7th Semester AIML Students Count: {sem7_count}")
    print(f"5th Semester AIML Students Count: {sem5_count}")
    
    print("\n--- SAMPLE 7TH SEMESTER STUDENTS FROM DATABASE ---")
    sem7_list = StudentProfile.query.filter_by(semester=7).order_by(StudentProfile.usn).all()
    for s in sem7_list[:15]:
        print(f"USN: {s.usn} | Name: {s.user.full_name} | Sem: {s.semester} | CGPA: {s.cgpa} | Backlogs Curr/Hist: {s.current_backlogs}/{s.history_of_backlogs}")
