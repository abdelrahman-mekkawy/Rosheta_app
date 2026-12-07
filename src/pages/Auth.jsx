import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { errorMessage } from "../api.js";
import Logo from "../components/Logo.jsx";

export default function Auth() {
  const [tab, setTab] = useState("login");
  const [role, setRole] = useState("doctor");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, register } = useApp();
  const navigate = useNavigate();

  const switchTab = (next) => {
    setTab(next);
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    if (tab === "signup" && name.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!email.includes("@") || password.length < 6) {
      setError("Enter a valid email and a password of at least 6 characters.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const u =
        tab === "login"
          ? await login(email.trim(), password)
          : await register({ name: name.trim(), email: email.trim(), password, role });
      navigate(u.role === "doctor" ? "/dashboard" : "/my-prescriptions");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth-brand">
        <Logo size={56} />
        <p>Your prescriptions, simplified.</p>
      </section>

      <section className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <div className="tabs" role="tablist">
            {["login", "signup"].map((t) => (
              <button
                type="button"
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={tab === t ? "tab active" : "tab"}
                onClick={() => switchTab(t)}
              >
                {t === "login" ? "Login" : "Create Account"}
              </button>
            ))}
          </div>

          {tab === "signup" && (
            <>
              <fieldset className="roles">
                <legend>I am a</legend>
                {["doctor", "patient"].map((r) => (
                  <label key={r} className="radio">
                    <input
                      type="radio"
                      name="role"
                      checked={role === r}
                      onChange={() => setRole(r)}
                    />
                    {r === "doctor" ? "Doctor" : "Patient"}
                  </label>
                ))}
              </fieldset>

              <label className="field">
                Full name
                <input
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
            </>
          )}

          <label className="field">
            Email address
            <input
              type="email"
              placeholder="example@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="field">
            Password
            <span className="pw">
              <input
                type={show ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button type="button" className="link" onClick={() => setShow(!show)}>
                {show ? "Hide" : "Show"}
              </button>
            </span>
          </label>

          {error && <p className="error" role="alert">{error}</p>}

          <button className="btn primary block" type="submit" disabled={loading}>
            {loading
              ? tab === "login"
                ? "Logging in..."
                : "Creating account..."
              : tab === "login"
              ? "Login"
              : "Create account"}
          </button>

          <p className="switch">
            {tab === "login" ? "Don't have an account? " : "Already have an account? "}
            <button
              type="button"
              className="link"
              onClick={() => switchTab(tab === "login" ? "signup" : "login")}
            >
              {tab === "login" ? "Create one" : "Log in"}
            </button>
          </p>

          {tab === "login" && (
            <p className="muted center" style={{ fontSize: 12, marginTop: 14 }}>
              Demo accounts: <strong>ahmed@rosheta.com</strong> (Doctor) ·{" "}
              <strong>sarah@example.com</strong> (Patient) · pw: <strong>123456</strong>
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
