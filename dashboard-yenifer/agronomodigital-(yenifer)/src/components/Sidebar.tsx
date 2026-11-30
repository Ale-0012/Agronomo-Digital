
import {
  BarChart3,
  Calculator,
  LayoutDashboard,
  LineChart,
  Sprout,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const menuItems = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    path: "/",
  },
  {
    label: "Precios",
    icon: Sprout,
    path: "/precios",
  },
  {
    label: "Proyección de costos agrícolas",
    icon: Calculator,
    path: "/proyeccion-costos",
  },
  {
    label: "Aptitud de cultivo",
    icon: BarChart3,
    path: "/comparativa",
  },
  {
    label: "Tendencias",
    icon: LineChart,
    path: "/tendencias",
  },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <aside className="relative isolate flex h-full min-h-screen w-64 shrink-0 flex-col overflow-hidden bg-[#1B5E20] text-white">

      {/* Decoración botánica de fondo */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 220"
        className="pointer-events-none absolute bottom-16 right-0 z-[-1] h-52 w-44 text-[#A5D6A7] opacity-20"
        fill="currentColor"
      >
        <path d="M88 220 C88 174 79 129 53 91 C76 101 97 125 101 155 C113 112 126 75 157 47 C160 88 142 124 111 151 C122 112 145 85 169 71 C164 114 141 151 105 171 C103 189 102 205 104 220 Z" />
        <path d="M85 182 C48 177 23 153 12 122 C44 126 71 146 85 182 Z" />
        <path d="M91 205 C53 206 28 187 15 159 C49 160 76 177 91 205 Z" />
        <path
          d="M96 220 C95 175 103 137 126 103"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>

      {/* Encabezado */}
      <div className="relative z-10 flex h-20 shrink-0 items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
          <Sprout size={24} />
        </div>

        <div>
          <h1 className="text-lg font-bold">AgrónomoDigital</h1>
          <p className="text-xs text-white/70">Gestión agrícola</p>
        </div>
      </div>

      {/* Menú principal */}
      <nav className="relative z-10 flex-1 px-4 py-6">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-white/50">
          Menú principal
        </p>

        <div className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onNavigate}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition hover:bg-white/10 hover:text-white ${isActive ? "bg-white/15 text-white" : "text-white/80"}`}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Don Agro, versión estática */}
      <div className="relative z-10 flex shrink-0 justify-center px-5 pb-3" aria-label="Don Agro, mascota oficial">
        <img
          src="/images/mascots/don-agro-estatico.png"
          alt="Don Agro de pie, con las manos en la cintura y una sonrisa amable"
          className="h-auto max-h-[17.5rem] w-full max-w-[13.75rem] object-contain"
          loading="lazy"
        />
      </div>

      {/* Pie de la barra lateral */}
      <div className="relative z-10 shrink-0 border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/10 p-4 backdrop-blur-sm">
          <p className="text-xs text-white/60">AgrónomoDigital</p>
          <p className="mt-1 text-sm font-semibold">
            Tu cosecha, tus decisiones.
          </p>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;

