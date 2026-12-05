import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";

let dbInstance = null;

export function getDb(customPath) {
  if (dbInstance) return dbInstance;

  const dbPath = path.resolve(
    customPath || process.env.DB_PATH || "server/data/rosheta.db"
  );
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");

  initSchema(db);
  seedDatabase(db);

  dbInstance = db;
  return db;
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('doctor', 'patient')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE,
      phone TEXT NOT NULL,
      last_visit TEXT NOT NULL DEFAULT '—',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(doctor_id, email)
    );

    CREATE TABLE IF NOT EXISTS prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      medication TEXT NOT NULL,
      dosage TEXT NOT NULL,
      frequency TEXT NOT NULL,
      duration TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedDatabase(db) {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM users").get();
  if (count > 0) return;

  const passwordHash = bcrypt.hashSync("123456", 10);

  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)"
  );
  const insertPatient = db.prepare(
    "INSERT INTO patients (doctor_id, user_id, name, email, phone, last_visit) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const insertPrescription = db.prepare(
    "INSERT INTO prescriptions (patient_id, doctor_id, date, medication, dosage, frequency, duration, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );

  db.exec("BEGIN");
  try {
    const ahmedId = insertUser.run(
      "Dr. Ahmed Hassan",
      "ahmed@rosheta.com",
      passwordHash,
      "doctor"
    ).lastInsertRowid;

    const fatimaId = insertUser.run(
      "Dr. Fatima Ali",
      "fatima@rosheta.com",
      passwordHash,
      "doctor"
    ).lastInsertRowid;

    const sarahUserId = insertUser.run(
      "Sarah Mohamed",
      "sarah@example.com",
      passwordHash,
      "patient"
    ).lastInsertRowid;

    const sarahPatientAhmedId = insertPatient.run(
      ahmedId,
      sarahUserId,
      "Sarah Mohamed",
      "sarah@example.com",
      "01012345678",
      "Apr 20, 2025"
    ).lastInsertRowid;

    insertPatient.run(
      ahmedId,
      null,
      "Omar Khaled",
      "omar@example.com",
      "01098765432",
      "Apr 18, 2025"
    );

    insertPatient.run(
      ahmedId,
      null,
      "Layla Ahmed",
      "layla@example.com",
      "01112345678",
      "Apr 15, 2025"
    );

    insertPatient.run(
      ahmedId,
      null,
      "Ali Hassan",
      "ali@example.com",
      "01234567890",
      "Apr 10, 2025"
    );

    const sarahPatientFatimaId = insertPatient.run(
      fatimaId,
      sarahUserId,
      "Sarah Mohamed",
      "sarah@example.com",
      "01012345678",
      "Mar 28, 2025"
    ).lastInsertRowid;

    insertPrescription.run(
      sarahPatientAhmedId,
      ahmedId,
      "Feb 15, 2025",
      "Ibuprofen 400 mg",
      "1 tablet",
      "Once daily",
      "3 days",
      "Take with food."
    );

    insertPrescription.run(
      sarahPatientFatimaId,
      fatimaId,
      "Mar 28, 2025",
      "Amoxicillin 500 mg",
      "1 capsule",
      "Three times daily",
      "7 days",
      "Finish the full course."
    );

    insertPrescription.run(
      sarahPatientAhmedId,
      ahmedId,
      "Apr 20, 2025",
      "Paracetamol 500 mg",
      "1 tablet",
      "Twice daily",
      "5 days",
      "Take after meals and drink plenty of water."
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
