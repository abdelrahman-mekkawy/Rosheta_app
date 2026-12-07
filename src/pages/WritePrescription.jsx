import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { errorMessage } from "../api.js";
import Logo from "../components/Logo.jsx";

const frequencies = [
  "Once daily",
  "Twice daily",
  "Three times daily",
  "Every 8 hours",
  "As needed",
];
const durations = ["3 days", "5 days", "7 days", "10 days", "14 days", "1 month"];

export default function WritePrescription() {
  const { user, patients, addPrescription } = useApp();
  const navigate = useNavigate();
  const [f, setF] = useState({
    patientId: patients[0]?.id ? String(patients[0].id) : "",
    medication: "",
    dosage: "",
    frequency: "",
    duration: "",
    notes: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!f.patientId && patients.length > 0) {
      setF((prev) => ({ ...prev, patientId: String(patients[0].id) }));
    }
  }, [patients, f.patientId]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const selectedPatient = patients.find((p) => String(p.id) === String(f.patientId));

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await addPrescription({
        patientId: Number(f.patientId),
        medication: f.medication.trim(),
        dosage: f.dosage.trim(),
        frequency: f.frequency,
        duration: f.duration,
        notes: f.notes.trim(),
      });
      navigate("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const today = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (patients.length === 0) {
    return (
      <div className="card pad">
        <h2>No patients available</h2>
        <p className="muted" style={{ marginBottom: 16 }}>
          Add a patient to your clinic before writing a prescription.
        </p>
        <Link to="/patients" state={{ openAdd: true }} className="btn primary">
          + Add Patient
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-head no-print">
        <div>
          <h1>Write Prescription</h1>
          <p className="muted">Create a new prescription for your patient</p>
        </div>
      </div>

      <div className="split">
        <form className="card pad no-print" onSubmit={save}>
          <label className="field">
            Patient name
            <select value={f.patientId} onChange={set("patientId")} required>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Medication name
            <input
              required
              placeholder="Enter medication name"
              value={f.medication}
              onChange={set("medication")}
            />
          </label>
          <div className="grid3">
            <label className="field">
              Dosage
              <input
                required
                placeholder="e.g. 500 mg"
                value={f.dosage}
                onChange={set("dosage")}
              />
            </label>
            <label className="field">
              Frequency
              <select required value={f.frequency} onChange={set("frequency")}>
                <option value="">e.g. Twice daily</option>
                {frequencies.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Duration
              <select required value={f.duration} onChange={set("duration")}>
                <option value="">e.g. 5 days</option>
                {durations.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            Additional instructions
            <textarea
              rows="4"
              placeholder="Write instructions here..."
              value={f.notes}
              onChange={set("notes")}
            />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Prescription"}
            </button>
            <button
              className="btn outline"
              type="button"
              onClick={() => navigate("/dashboard")}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>

        <section className="card pad print-area">
          <div className="between">
            <h3>Prescription Preview</h3>
            <button
              type="button"
              className="btn sm outline no-print"
              onClick={() => window.print()}
            >
              Print
            </button>
          </div>
          <Logo />
          <dl className="meta">
            <div>
              <dt>Patient</dt>
              <dd>{selectedPatient?.name || "—"}</dd>
            </div>
            <div>
              <dt>Doctor</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{today}</dd>
            </div>
          </dl>
          <h4>Medication</h4>
          <div className="med">
            <strong>{f.medication || "Medication name"}</strong>
            <p>Dosage: {f.dosage || "—"}</p>
            <p>Frequency: {f.frequency || "—"}</p>
            <p>Duration: {f.duration || "—"}</p>
          </div>
          <h4>Additional Instructions</h4>
          <p className="muted">{f.notes || "—"}</p>
        </section>
      </div>
    </>
  );
}
