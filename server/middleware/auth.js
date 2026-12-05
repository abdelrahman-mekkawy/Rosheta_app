import jwt from "jsonwebtoken";
import { getDb } from "../db.js";
import { sanitizeUser } from "../utils/format.js";

export function getJwtSecret() {
  return process.env.JWT_SECRET || "rosheta_dev_secret_change_in_production_2026";
}

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication required." });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: "Authentication required." });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const db = getDb();
    const row = db
      .prepare("SELECT id, name, email, role FROM users WHERE id = ?")
      .get(Number(payload.sub));

    if (!row) {
      return res.status(401).json({ message: "Session is no longer valid." });
    }

    req.user = sanitizeUser(row);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You are not authorized for this action." });
    }
    next();
  };
}
