import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  createPatient,
  createPrescription,
  getPatients,
  getPrescriptions,
  loginApi,
  meApi,
  registerApi,
} from "../api.js";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(() => !!localStorage.getItem("token"));
  const [dataLoading, setDataLoading] = useState(false);
  const [patients, setPatients] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);

  const loadClinicData = useCallback(async (activeUser) => {
    if (!activeUser) return;
    setDataLoading(true);
    try {
      const [patList, rxList] = await Promise.all([
        activeUser.role === "doctor" ? getPatients() : Promise.resolve([]),
        getPrescriptions(),
      ]);
      setPatients(patList);
      setPrescriptions(rxList);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const freshUser = await meApi();
        if (cancelled) return;
        setUser(freshUser);
        localStorage.setItem("user", JSON.stringify(freshUser));
        await loadClinicData(freshUser);
      } catch {
        if (cancelled) return;
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
        setPatients([]);
        setPrescriptions([]);
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadClinicData]);

  const login = async (email, password) => {
    const { token, user: loggedInUser } = await loginApi(email, password);
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    await loadClinicData(loggedInUser);
    return loggedInUser;
  };

  const register = async (data) => {
    const { token, user: registeredUser } = await registerApi(data);
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(registeredUser));
    setUser(registeredUser);
    await loadClinicData(registeredUser);
    return registeredUser;
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setPatients([]);
    setPrescriptions([]);
  };

  const addPatient = async (p) => {
    const created = await createPatient(p);
    setPatients((prev) => [created, ...prev]);
    return created;
  };

  const addPrescription = async (rx) => {
    const created = await createPrescription(rx);
    setPrescriptions((prev) => [created, ...prev]);
    setPatients((prev) =>
      prev.map((p) =>
        p.id === created.patientId ? { ...p, lastVisit: created.date } : p
      )
    );
    return created;
  };

  const refreshData = useCallback(() => loadClinicData(user), [loadClinicData, user]);

  return (
    <Ctx.Provider
      value={{
        user,
        authLoading,
        dataLoading,
        login,
        register,
        logout,
        patients,
        addPatient,
        prescriptions,
        addPrescription,
        refreshData,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
