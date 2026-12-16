import sqlite3, json
from datetime import datetime

CONN = sqlite3.connect(":memory:")
CONN.row_factory = sqlite3.Row

def init_db():
    c = CONN.cursor()
    c.executescript("""
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY, name TEXT, age INTEGER, blood_group TEXT, allergies TEXT, primary_doctor TEXT
    );
    CREATE TABLE IF NOT EXISTS medical_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT, visit_date TEXT, diagnosis TEXT, prescription TEXT, notes TEXT
    );
    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id TEXT, doctor_name TEXT, department TEXT, scheduled_at TEXT, status TEXT
    );
    """)
    if c.execute("SELECT COUNT(*) FROM patients").fetchone()[0] == 0:
        c.executemany("INSERT INTO patients VALUES (?,?,?,?,?,?)", [
            ("P-1001", "Aarav Sharma", 34, "O+", "Penicillin", "Dr. Maya Nair"),
            ("P-1002", "Priya Verma", 58, "B+", "None", "Dr. R. Kulkarni"),
            ("P-1003", "Rohan Thapa", 27, "A-", "Sulfa Drugs", "Dr. Maya Nair"),
        ])
        c.executemany("INSERT INTO medical_records (patient_id,visit_date,diagnosis,prescription,notes) VALUES (?,?,?,?,?)", [
            ("P-1001", "2026-09-14", "Mild Seasonal Asthma", "Budesonide Inhaler 200mcg", "SpO2 98%, clear follow-up in 4 weeks"),
            ("P-1001", "2026-10-22", "Acute Sinusitis", "Azithromycin 500mg (Penicillin-safe)", "Avoid beta-lactams due to allergy"),
            ("P-1002", "2026-10-05", "Stage 1 Hypertension", "Amlodipine 5mg OD", "BP 138/86 mmHg, low-sodium diet advised"),
            ("P-1003", "2026-11-02", "Sports Ankle Sprain", "Ibuprofen 400mg PRN + R.I.C.E.", "No fracture on X-ray"),
        ])
        c.executemany("INSERT INTO appointments (patient_id,doctor_name,department,scheduled_at,status) VALUES (?,?,?,?,?)", [
            ("P-1001", "Dr. Maya Nair", "Pulmonology", "2026-12-20 10:30", "Confirmed"),
            ("P-1002", "Dr. R. Kulkarni", "Cardiology", "2026-12-21 14:00", "Confirmed"),
        ])
        CONN.commit()

init_db()

def list_patients():
    return [dict(r) for r in CONN.execute("SELECT * FROM patients").fetchall()]

def summarize_patient(pid: str):
    p = CONN.execute("SELECT * FROM patients WHERE id=?", (pid,)).fetchone()
    if not p:
        return {"error": f"Patient {pid} not found"}
    recs = [dict(r) for r in CONN.execute("SELECT * FROM medical_records WHERE patient_id=? ORDER BY visit_date DESC", (pid,)).fetchall()]
    appts = [dict(r) for r in CONN.execute("SELECT * FROM appointments WHERE patient_id=?", (pid,)).fetchall()]
    diag_str = "; ".join(f"{r['visit_date']}: {r['diagnosis']} ({r['prescription']})" for r in recs)
    summary = f"Clinical Summary for {p['name']} ({p['id']}, {p['age']}y, {p['blood_group']}): Allergies=[{p['allergies']}]. Primary MD={p['primary_doctor']}. History: {diag_str}. Upcoming appointments: {len(appts)}."
    return {"mode": "sql-extractive (Pyodide SQLite)", "patient": dict(p), "records": recs, "appointments": appts, "summary": summary}

def query_erp(q: str):
    ql = q.lower()
    if "allerg" in ql:
        rows = [dict(r) for r in CONN.execute("SELECT id, name, allergies FROM patients WHERE allergies != 'None'").fetchall()]
        return {"route": "sql-router:allergies", "rows": rows, "answer": f"Found {len(rows)} patient(s) with recorded drug allergies."}
    if "appoint" in ql or "schedule" in ql:
        rows = [dict(r) for r in CONN.execute("SELECT a.*, p.name FROM appointments a JOIN patients p ON a.patient_id=p.id").fetchall()]
        return {"route": "sql-router:appointments", "rows": rows, "answer": f"Retrieved {len(rows)} scheduled hospital appointment(s)."}
    if "prescrip" in ql or "med" in ql or "diagnos" in ql:
        rows = [dict(r) for r in CONN.execute("SELECT m.*, p.name FROM medical_records m JOIN patients p ON m.patient_id=p.id").fetchall()]
        return {"route": "sql-router:clinical_records", "rows": rows, "answer": f"Retrieved {len(rows)} clinical diagnosis & prescription record(s)."}
    rows = list_patients()
    return {"route": "sql-router:patients", "rows": rows, "answer": f"Showing all {len(rows)} registered patients in CareConnect+ SQLite ERP."}

def book_appointment(pid: str, doctor: str, dept: str, when: str):
    CONN.execute("INSERT INTO appointments (patient_id,doctor_name,department,scheduled_at,status) VALUES (?,?,?,?,?)", (pid, doctor, dept, when, "Confirmed"))
    CONN.commit()
    return {"ok": True, "appointments": [dict(r) for r in CONN.execute("SELECT * FROM appointments").fetchall()]}
