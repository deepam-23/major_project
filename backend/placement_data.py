import hashlib
import json


PLACEMENT_OUTCOMES = [
    {"batch": "2024", "candidate": "Sukruta Suresh Handral", "company": "Barracuda", "details": "Internship Based", "package_lpa": None, "package_display": "₹20,000 - ₹30,000/month"},
    {"batch": "2024", "candidate": "Arun Indi", "company": "Barracuda", "details": "Internship Based", "package_lpa": None, "package_display": "₹20,000 - ₹30,000/month"},
    {"batch": "2024", "candidate": "Makinenei Aditya Vardhan", "company": "Barracuda", "details": "Internship Based", "package_lpa": None, "package_display": "₹20,000 - ₹30,000/month"},
    {"batch": "2024", "candidate": "Nishita Arun Naragund", "company": "Barracuda", "details": "Internship Based", "package_lpa": None, "package_display": "₹20,000 - ₹30,000/month"},
    {"batch": "2024", "candidate": "Aditya Makinenei", "company": "TCS Ninja", "details": "", "package_lpa": 3.30, "package_display": "₹3.30 LPA"},
    {"batch": "2024", "candidate": "Aishwarya Basavaraj Bani", "company": "Caterpillar", "details": "Based on Internship Performance", "package_lpa": None, "package_display": "Internship performance based"},
    {"batch": "2024", "candidate": "Anita Basavaraj Maninagar", "company": "Accenture", "details": "", "package_lpa": 4.50, "package_display": "₹4.50 LPA"},
    {"batch": "2024", "candidate": "Arun Indi", "company": "Accenture", "details": "", "package_lpa": 4.50, "package_display": "₹4.50 LPA"},
    {"batch": "2024", "candidate": "Krutika Badiger", "company": "Accenture", "details": "", "package_lpa": 4.50, "package_display": "₹4.50 LPA"},
    {"batch": "2024", "candidate": "Aishwarya Basavaraj Bani", "company": "Capgemini", "details": "", "package_lpa": 4.25, "package_display": "₹4.25 LPA"},
    {"batch": "2024", "candidate": "Raksha Dhanapal", "company": "TCS Ninja", "details": "Partially obscured in source", "package_lpa": 3.30, "package_display": "₹3.30 LPA"},
    {"batch": "2024", "candidate": "Tanuja Yaragoppa", "company": "TCS Ninja", "details": "", "package_lpa": 3.30, "package_display": "₹3.30 LPA"},
    {"batch": "2024", "candidate": "Sakshi Sonagaj", "company": "Cognizant GenC", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2024", "candidate": "Makinenei Aditya Vardhan", "company": "Barracuda", "details": "Upgrade: Internship to Full-time", "package_lpa": 8.58, "package_display": "₹8.58 LPA"},
    {"batch": "2024", "candidate": "Arun Indi", "company": "Barracuda", "details": "Upgrade: Internship to Full-time", "package_lpa": 8.58, "package_display": "₹8.58 LPA"},
    {"batch": "2024", "candidate": "Makinenei Aditya Vardhan", "company": "TCS Digital", "details": "Upgrade: Ninja to Digital", "package_lpa": 7.00, "package_display": "₹7.00 LPA"},

    {"batch": "2025", "candidate": "Aliza Rizwan Pathan", "company": "TCS Ninja", "details": "", "package_lpa": 3.36, "package_display": "₹3.36 LPA"},
    {"batch": "2025", "candidate": "Hrishikesh Jakanur", "company": "TCS Ninja", "details": "", "package_lpa": 3.36, "package_display": "₹3.36 LPA"},
    {"batch": "2025", "candidate": "Vishal S Nala", "company": "TCS Ninja", "details": "", "package_lpa": 3.36, "package_display": "₹3.36 LPA"},
    {"batch": "2025", "candidate": "Mohanrao Kulkarni", "company": "Infosys", "details": "", "package_lpa": 9.50, "package_display": "₹9.50 LPA"},

    {"batch": "2026", "candidate": "Ishwarappa Mullur", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "Parth Basanagouda Ishwarappagol", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "Praveenkumar Pattar", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "Prerana Umadi", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "Rugved C Sangulkar", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "S Vijaya Kumar", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "Suhas Mokhashi", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "Suman Basavaraj Kamatar", "company": "Cognizant Gen C", "details": "", "package_lpa": 4.00, "package_display": "₹4.00 LPA"},
    {"batch": "2026", "candidate": "S Vijaya Kumar", "company": "Infosys", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2026", "candidate": "Om Shahapur", "company": "Infosys", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2026", "candidate": "Suhas V Sugalli", "company": "Infosys", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2026", "candidate": "Rugved C. Sangulkar", "company": "Cognizant Gen C Next", "details": "", "package_lpa": 6.75, "package_display": "₹6.75 LPA"},
    {"batch": "2026", "candidate": "Parth B Ishwarappagol", "company": "Infosys", "details": "Digital Specialist Engineer", "package_lpa": 6.25, "package_display": "₹6.25 LPA"},
    {"batch": "2026", "candidate": "Sahana P Hunur", "company": "Infobell IT Solutions Pvt Ltd", "details": "", "package_lpa": 4.50, "package_display": "₹4.50 LPA"},

    {"batch": "2027", "candidate": "Pramodini Venkanagouda Goudar", "company": "Infosys", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2027", "candidate": "Rahul Ketan Savla", "company": "Infosys", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2027", "candidate": "Sandesh Joshi", "company": "Infosys", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2027", "candidate": "Shankar Basappa Dharwad", "company": "Infosys", "details": "", "package_lpa": 3.60, "package_display": "₹3.60 LPA"},
    {"batch": "2027", "candidate": "Anagha Belagali", "company": "Natixis", "details": "Internship and Full-time Employment", "package_lpa": None, "package_display": "Internship + Full-time (Package not listed)"},
    {"batch": "2027", "candidate": "Tubatasneem S. Watchmaker", "company": "Natixis", "details": "Internship and Full-time Employment", "package_lpa": None, "package_display": "Internship + Full-time (Package not listed)"},
]


def placement_summary():
    numeric_packages = [
        record["package_lpa"]
        for record in PLACEMENT_OUTCOMES
        if record["package_lpa"] is not None
    ]
    batch_counts = {}
    batch_packages = {}
    for record in PLACEMENT_OUTCOMES:
        batch_counts[record["batch"]] = batch_counts.get(record["batch"], 0) + 1
        if record["package_lpa"] is not None:
            batch_packages.setdefault(record["batch"], []).append(record["package_lpa"])

    return {
        "total_records": len(PLACEMENT_OUTCOMES),
        "confirmed_package_records": len(numeric_packages),
        "average_package_lpa": round(sum(numeric_packages) / len(numeric_packages), 2) if numeric_packages else None,
        "highest_package_lpa": round(max(numeric_packages), 2) if numeric_packages else None,
        "batch_counts": batch_counts,
        "batch_analytics": [
            {
                "batch": batch,
                "total_records": batch_counts[batch],
                "confirmed_package_records": len(batch_packages.get(batch, [])),
                "average_package_lpa": round(sum(batch_packages[batch]) / len(batch_packages[batch]), 2)
                if batch_packages.get(batch) else None,
                "highest_package_lpa": round(max(batch_packages[batch]), 2)
                if batch_packages.get(batch) else None,
            }
            for batch in sorted(batch_counts)
        ],
        "package_distribution": [
            {"range": "> 8 LPA", "count": sum(value > 8 for value in numeric_packages)},
            {"range": "5 - 8 LPA", "count": sum(5 <= value <= 8 for value in numeric_packages)},
            {"range": "< 5 LPA", "count": sum(value < 5 for value in numeric_packages)},
        ],
        "calculation_basis": "Arithmetic mean of listed annual LPA offers; monthly internship stipends and records without an LPA are excluded.",
    }


def placement_outcomes_with_ids():
    outcomes = []
    duplicate_counts = {}
    for record in PLACEMENT_OUTCOMES:
        batch = record["batch"]
        signature = json.dumps([
            record["batch"], record["candidate"], record["company"],
            record["details"], record["package_lpa"], record["package_display"],
        ], ensure_ascii=True, separators=(',', ':'))
        duplicate_counts[signature] = duplicate_counts.get(signature, 0) + 1
        digest = hashlib.sha256(signature.encode('utf-8')).hexdigest()[:12]
        outcome = {
            **record,
            "outcome_id": f"{batch}-{digest}-{duplicate_counts[signature]:02d}",
            "outcome_type": (
                "Internship + full-time" if "Internship and Full-time" in record["details"]
                else "PPO / upgrade" if record["details"].startswith("Upgrade:")
                else "Internship" if record["package_lpa"] is None
                else "Full-time offer"
            ),
        }
        outcomes.append(outcome)
    return outcomes
