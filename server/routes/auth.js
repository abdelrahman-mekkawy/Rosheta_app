import { Router } from "express";
import bcrypt from "bcryptjs";
import { getDb } from "../db.js";
import { requireAuth, signToken } from "../middleware/auth.js";
import { isValidEmail, sanitizeUser } from "../utils/format.js";

const router = Router();

router.post("/register", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const role = req.body?.role === "patient" ? "patient" : req.body?.role === "doctor" ? "doctor" : "";

  if (name.length < 2) {
    return res.status(400).json({ message: "Please enter your full name (at least 2 characters)." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters long." });
  }
  if (!role) {
    return res.status(400).json({ message: "Role must be either doctor or patient." });
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)")
    .run(name, email, passwordHash, role);

  const userId = Number(result.lastInsertRowid);

  // Link any existing clinic patient records with the same email to this patient user
  if (role === "patient") {
    db.prepare("UPDATE patients SET user_id = ? WHERE email = ? AND user_id IS NULL").run(
      userId,
      email
    );
  }

  const row = db
    .prepare("SELECT id, name, email, role FROM users WHERE id = ?")
    .get(userId);
  const user = sanitizeUser(row);
  const token = signToken(user);

  return res.status(201).json({ token, user });
});

router.post("/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!isValidEmail(email) || password.length < 6) {
    return res.status(400).json({ message: "Enter a valid email and a password of at least 6 characters." });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT id, name, email, password_hash, role FROM users WHERE email = ?")
    .get(email);

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  const user = sanitizeUser(row);
  const token = signToken(user);

  return res.json({ token, user });
});

router.get("/me", requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
