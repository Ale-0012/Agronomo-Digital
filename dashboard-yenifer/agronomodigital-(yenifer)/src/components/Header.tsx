import { useEffect, useState } from "react";
import { Bell, LogOut, Menu, UserCircle, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { clearSession, getSessionUser, SESSION_CHANGED_EVENT } from "../services/session";

function getGreeting(date: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "America/El_Salvador",
    }).format(date),
  );

  if (hour >= 5 && hour < 12) return "Buenos días";
  if (hour >= 12 && hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());
  const [userName, setUserName] = useState(() => getSessionUser() ?? "Agricultor");
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    const refreshName = () => setUserName(getSessionUser() ?? "Agricultor");
    window.addEventListener(SESSION_CHANGED_EVENT, refreshName);
    window.addEventListener("storage", refreshName);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(SESSION_CHANGED_EVENT, refreshName);
      window.removeEventListener("storage", refreshName);
    };
  }, []);

  return (
    <header className="relative z-20 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Abrir menú"
          onClick={onMenuClick}
        >
          <Menu size={24} />
        </button>
        <div>
          <p className="text-xs font-medium text-slate-400">Panel de control</p>
          <h2 className="text-lg font-bold text-slate-800 md:text-xl">
            {getGreeting(now)} 👋
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative">
          <button
            type="button"
            className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"
            aria-label={notificationsOpen ? "Cerrar notificaciones" : "Notificaciones"}
            aria-expanded={notificationsOpen}
            onClick={() => setNotificationsOpen((open) => !open)}
          >
            {notificationsOpen ? <X size={21} /> : <Bell size={21} />}
          </button>
          {notificationsOpen && (
            <section className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-lg sm:w-80" aria-label="Panel de notificaciones">
              <h3 className="font-semibold text-slate-800">Notificaciones</h3>
              <p className="mt-3 text-sm text-slate-500">No hay avisos nuevos.</p>
            </section>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-2 border-l border-slate-200 pl-3 sm:pl-4">
          <UserCircle size={28} className="shrink-0 text-[#1B5E20] sm:h-8 sm:w-8" />
          <div>
            <p className="max-w-36 truncate text-sm font-semibold text-slate-700">{userName}</p>
            <p className="text-xs text-slate-400">Mi cuenta</p>
          </div>
        </div>
        <button
          type="button"
          className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          onClick={() => { clearSession(); navigate("/login", { replace: true }); }}
        >
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
}

export default Header;
