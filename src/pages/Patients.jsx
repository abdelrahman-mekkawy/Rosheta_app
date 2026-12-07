import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { errorMessage } from "../api.js";

function AddPatientModal({ onClose }) {
  const { addPatient } = useApp();
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await addPatient({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <form
        className="modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
        role="dialog"
        aria-label="Add new patient"
      >
        <div className="modal-head">
          <h3>Add New Patient</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <label className="field">
          Full name
          <input
            required
            placeholder="Enter patient name"
            value={form.name}
            onChange={set("name")}
          />
        </label>
        <label className="field">
          Email address
          <input
            required
            type="email"
            placeholder="patient@example.com"
            value={form.email}
            onChange={set("email")}
          />
        </label>
        <label className="field">
          Phone number
          <input
            required
            placeholder="Enter phone number"
            value={form.phone}
            onChange={set("phone")}
          />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="btn primary grow" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Patient"}
          </button>
          <button className="btn outline grow" type="button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Patients() {
  const { patients, prescriptions, dataLoading } = useApp();
  const [q, setQ] = useState("");
  const location = useLocation();
  const [open, setOpen] = useState(!!location.state?.openAdd);

  const query = q.trim().toLowerCase();
  const list = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(query) ||
      p.phone.toLowerCase().includes(query) ||
      p.email.toLowerCase().includes(query)
  );

  const lastRx = (p) =>
    prescriptions.find((r) => r.patientId === p.id || r.patient === p.name);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Patients</h1>
          <p className="muted">Manage your patients</p>
        </div>
        <div className="row">
          <Link to="/write-prescription" className="btn outline">
            Write Prescription
          </Link>
          <button className="btn primary" onClick={() => setOpen(true)}>
            + Add Patient
          </button>
        </div>
      </div>

      <input
        className="search"
        placeholder="Search patients..."
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search patients"
      />

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Patient Name</th>
              <th>Phone Number</th>
              <th>Last Visit</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const rx = lastRx(p);
              return (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.phone}</td>
                  <td>{p.lastVisit}</td>
                  <td>
                    {rx ? (
                      <Link to={`/prescriptions/${rx.id}`} className="btn sm outline">
                        View
                      </Link>
                    ) : (
                      <span className="muted">No prescriptions</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {!dataLoading && list.length === 0 && (
              <tr>
                <td colSpan="4" className="muted center">
                  {patients.length === 0
                    ? "No patients yet. Click + Add Patient to add one."
                    : "No patients match your search."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && <AddPatientModal onClose={() => setOpen(false)} />}
    </>
  );
}
