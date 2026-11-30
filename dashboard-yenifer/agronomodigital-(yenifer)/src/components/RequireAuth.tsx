import { useEffect, useState } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { getAccessToken, SESSION_EXPIRED_EVENT, SESSION_CHANGED_EVENT } from "../services/session";

export default function RequireAuth() {
  const [authenticated, setAuthenticated] = useState(() => Boolean(getAccessToken()));
  const navigate = useNavigate();

  useEffect(() => {
    const onExpired = () => {
      setAuthenticated(false);
      navigate("/login", { replace: true });
    };
    const onChanged = () => setAuthenticated(Boolean(getAccessToken()));
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener(SESSION_CHANGED_EVENT, onChanged);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener(SESSION_CHANGED_EVENT, onChanged);
    };
  }, [navigate]);

  return authenticated ? <Outlet /> : <Navigate to="/login" replace />;
}
