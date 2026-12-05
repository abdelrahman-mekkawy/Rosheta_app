import { Router } from "express";
import { getDb } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { formatDisplayDate } from "../utils/format.js";

const router = Router();

router.use(requireAuth);

const BASE_SELECT = `
  SELECT
    rx.id,
    rx.patient_id AS patientId,
    pat.name AS patient,
    pat.email AS patientEmail,
    pat.user_id AS patientUserId,
    rx.doctor_id AS doctorId,
    doc.name AS doctor,
    rx.date,
    rx.medication,
    rx.dosage,
    rx.frequency,
    rx.duration,
    rx.notes,
    rx.created_at AS createdAt
  FROM prescriptions rx
  JOIN patients pat ON pat.id = rx.patient_id
  JOIN users doc ON doc.id = rx.doctor_id
`;

function formatPrescription(row) {
  return {
    id: row.id,
    patientId: row.patientId,
    patient: row.patient,
    doctorId: row.doctorId,
    doctor: row.doctor,
    date: row.date,
    medication: row.medication,
    dosage: row.dosage,
    frequency: row.frequency,
    duration: row.duration,
    notes: row.notes,
    createdAt: row.createdAt,
  };
}

function canAccessPrescription(row, user) {
  if (user.role === "doctor") {
    return row.doctorId === user.id;
  }
  return (
    row.patientUserId === user.id ||
    String(row.patientEmail || "").toLowerCase() === String(user.email || "").toLowerCase()
  );
}

router.get("/", (req, res) => {
  const db = getDb();
  let rows;

  if (req.user.role === "doctor") {
    rows = db
      .prepare(`${BASE_SELECT} WHERE rx.doctor_id = ? ORDER BY rx.id DESC`)
      .all(req.user.id);
  } else {
    rows = db
      .prepare(
        `${BASE_SELECT}
         WHERE pat.user_id = ? OR LOWER(pat.email) = LOWER(?)
         ORDER BY rx.id DESC`
      )
      .all(req.user.id, req.user.email);
  }

  return res.json(rows.map(formatPrescription));
});

router.get("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Invalid prescription ID." });
  }

  const db = getDb();
  const row = db.prepare(`${BASE_SELECT} WHERE rx.id = ?`).get(id);

  if (!row) {
    return res.status(404).json({ message: "Prescription not found." });
  }

  if (!canAccessPrescription(row, req.user)) {
    return res.status(403).json({ message: "You do not have access to this prescription." });
  }

  return res.json(formatPrescription(row));
});

router.post("/", requireRole("doctor"), (req, res) => {
  const patientId = Number(req.body?.patientId);
  const medication = String(req.body?.medication || "").trim();
  const dosage = String(req.body?.dosage || "").trim();
  const frequency = String(req.body?.frequency || "").trim();
  const duration = String(req.body?.duration || "").trim();
  const notes = String(req.body?.notes || "").trim();

  if (!Number.isInteger(patientId) || patientId <= 0) {
    return res.status(400).json({ message: "Please select a valid patient." });
  }
  if (!medication || !dosage || !frequency || !duration) {
    return res
      .status(400)
      .json({ message: "Medication, dosage, frequency, and duration are required." });
  }

  const db = getDb();
  const patient = db
    .prepare("SELECT id, doctor_id FROM patients WHERE id = ?")
    .get(patientId);

  if (!patient) {
    return res.status(404).json({ message: "Patient not found." });
  }
  if (patient.doctor_id !== req.user.id) {
    return res.status(403).json({ message: "You can only write prescriptions for your own patients." });
  }

  const date = formatDisplayDate(new Date());

  db.exec("BEGIN");
  let createdId;
  try {
    const result = db
      .prepare(
        `INSERT INTO prescriptions
          (patient_id, doctor_id, date, medication, dosage, frequency, duration, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(patientId, req.user.id, date, medication, dosage, frequency, duration, notes);

    createdId = Number(result.lastInsertRowid);

    db.prepare("UPDATE patients SET last_visit = ? WHERE id = ?").run(date, patientId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const created = db.prepare(`${BASE_SELECT} WHERE rx.id = ?`).get(createdId);
  return res.status(201).json(formatPrescription(created));
});

router.delete("/:id", requireRole("doctor"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Invalid prescription ID." });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT id, patient_id, doctor_id FROM prescriptions WHERE id = ?")
    .get(id);

  if (!existing) {
    return res.status(404).json({ message: "Prescription not found." });
  }
  if (existing.doctor_id !== req.user.id) {
    return res.status(403).json({ message: "You do not have permission to delete this prescription." });
  }

  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM prescriptions WHERE id = ?").run(id);
    const latest = db
      .prepare("SELECT date FROM prescriptions WHERE patient_id = ? ORDER BY id DESC LIMIT 1")
      .get(existing.patient_id);
    db.prepare("UPDATE patients SET last_visit = ? WHERE id = ?").run(
      latest ? latest.date : "—",
      existing.patient_id
    );
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return res.json({ message: "Prescription deleted." });
});

export default router;
