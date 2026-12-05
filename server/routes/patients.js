import { Router } from "express";
import { getDb } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { isValidEmail } from "../utils/format.js";

const router = Router();

router.use(requireAuth, requireRole("doctor"));

function formatPatient(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    lastVisit: row.last_visit,
  };
}

router.get("/", (req, res) => {
  const q = String(req.query.q || "").trim();
  const db = getDb();

  let rows;
  if (q) {
    const pattern = `%${q}%`;
    rows = db
      .prepare(
        `SELECT id, name, email, phone, last_visit
         FROM patients
         WHERE doctor_id = ?
           AND (name LIKE ? OR phone LIKE ? OR email LIKE ?)
         ORDER BY id DESC`
      )
      .all(req.user.id, pattern, pattern, pattern);
  } else {
    rows = db
      .prepare(
        `SELECT id, name, email, phone, last_visit
         FROM patients
         WHERE doctor_id = ?
         ORDER BY id DESC`
      )
      .all(req.user.id);
  }

  return res.json(rows.map(formatPatient));
});

router.get("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Invalid patient ID." });
  }

  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, name, email, phone, last_visit FROM patients WHERE id = ? AND doctor_id = ?"
    )
    .get(id, req.user.id);

  if (!row) {
    return res.status(404).json({ message: "Patient not found." });
  }

  return res.json(formatPatient(row));
});

router.post("/", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const phone = String(req.body?.phone || "").trim();

  if (name.length < 2) {
    return res.status(400).json({ message: "Patient name must be at least 2 characters." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid patient email address." });
  }
  if (phone.length < 6) {
    return res.status(400).json({ message: "Please enter a valid phone number." });
  }

  const db = getDb();
  const duplicate = db
    .prepare("SELECT id FROM patients WHERE doctor_id = ? AND email = ?")
    .get(req.user.id, email);

  if (duplicate) {
    return res
      .status(409)
      .json({ message: "A patient with this email already exists in your list." });
  }

  const linkedUser = db
    .prepare("SELECT id FROM users WHERE email = ? AND role = 'patient'")
    .get(email);

  const result = db
    .prepare(
      "INSERT INTO patients (doctor_id, user_id, name, email, phone, last_visit) VALUES (?, ?, ?, ?, ?, '—')"
    )
    .run(req.user.id, linkedUser ? linkedUser.id : null, name, email, phone);

  const created = db
    .prepare("SELECT id, name, email, phone, last_visit FROM patients WHERE id = ?")
    .get(Number(result.lastInsertRowid));

  return res.status(201).json(formatPatient(created));
});

router.put("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Invalid patient ID." });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT id, name, email, phone, last_visit FROM patients WHERE id = ? AND doctor_id = ?")
    .get(id, req.user.id);

  if (!existing) {
    return res.status(404).json({ message: "Patient not found." });
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const email =
    req.body?.email !== undefined ? String(req.body.email).trim().toLowerCase() : existing.email;
  const phone = req.body?.phone !== undefined ? String(req.body.phone).trim() : existing.phone;

  if (name.length < 2) {
    return res.status(400).json({ message: "Patient name must be at least 2 characters." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid patient email address." });
  }
  if (phone.length < 6) {
    return res.status(400).json({ message: "Please enter a valid phone number." });
  }

  const conflict = db
    .prepare("SELECT id FROM patients WHERE doctor_id = ? AND email = ? AND id != ?")
    .get(req.user.id, email, id);

  if (conflict) {
    return res
      .status(409)
      .json({ message: "Another patient with this email already exists in your list." });
  }

  const linkedUser = db
    .prepare("SELECT id FROM users WHERE email = ? AND role = 'patient'")
    .get(email);

  db.prepare(
    "UPDATE patients SET name = ?, email = ?, phone = ?, user_id = ? WHERE id = ? AND doctor_id = ?"
  ).run(name, email, phone, linkedUser ? linkedUser.id : null, id, req.user.id);

  const updated = db
    .prepare("SELECT id, name, email, phone, last_visit FROM patients WHERE id = ?")
    .get(id);

  return res.json(formatPatient(updated));
});

router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Invalid patient ID." });
  }

  const db = getDb();
  const result = db
    .prepare("DELETE FROM patients WHERE id = ? AND doctor_id = ?")
    .run(id, req.user.id);

  if (result.changes === 0) {
    return res.status(404).json({ message: "Patient not found." });
  }

  return res.json({ message: "Patient deleted." });
});

export default router;
