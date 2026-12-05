import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

// Attach JWT token to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Clear session and redirect on expired/invalid token
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes("/auth/")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/";
    }
    return Promise.reject(err);
  }
);

export const errorMessage = (err) =>
  err.response?.data?.message || "Something went wrong. Please try again.";

/* ---------- Auth ---------- */
export const loginApi = (email, password) =>
  api.post("/auth/login", { email, password }).then((r) => r.data); // { token, user }

export const registerApi = (data) =>
  api.post("/auth/register", data).then((r) => r.data); // { token, user }

export const meApi = () => api.get("/auth/me").then((r) => r.data.user);

/* ---------- Patients ---------- */
export const getPatients = (q = "") =>
  api.get("/patients", { params: q ? { q } : {} }).then((r) => r.data);

export const createPatient = (data) =>
  api.post("/patients", data).then((r) => r.data); // { name, email, phone }

/* ---------- Prescriptions ---------- */
export const getPrescriptions = () =>
  api.get("/prescriptions").then((r) => r.data);

export const getPrescription = (id) =>
  api.get(`/prescriptions/${id}`).then((r) => r.data);

export const createPrescription = (data) =>
  api.post("/prescriptions", data).then((r) => r.data);
// { patientId, medication, dosage, frequency, duration, notes }
