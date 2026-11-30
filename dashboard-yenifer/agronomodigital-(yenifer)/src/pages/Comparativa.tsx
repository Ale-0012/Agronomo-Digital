import { useMemo, useState } from "react";
import { Sprout, CheckCircle2, Droplets, Sun, Mountain, type LucideIcon } from "lucide-react";
import { products } from "../data/products";

// Orientación nacional basada en estudios de vulnerabilidad/aptitud para El Salvador (CIAT/CATIE),
// zonificación agrícola OEA y experiencias de extensión CENTA. La aptitud final depende del lote.
const departments = ["Ahuachapán", "Santa Ana", "Sonsonate", "La Libertad", "Chalatenango", "San Salvador", "Cuscatlán", "La Paz", "Cabañas", "San Vicente", "Usulután", "San Miguel", "Morazán", "La Unión"];
const crops = [
  { name: "Maíz Blanco", ids: [1], zones: ["Chalatenango", "Santa Ana", "Cabañas", "San Vicente", "Usulután"], view: "Apto en zonas templadas o cálidas con distribución de lluvia suficiente.", note: "Altitud media, 20–28 °C, lluvia estacional y suelos profundos con drenaje moderado." },
  { name: "Maíz Amarillo", ids: [2], zones: ["Santa Ana", "Ahuachapán", "Cabañas", "San Vicente", "Usulután"], view: "Adecuado en valles y zonas interiores con manejo de agua.", note: "Altitud baja a media, 22–30 °C, lluvia estacional y suelos francos bien drenados." },
  { name: "Frijol Rojo / Seda", ids: [3], zones: ["Chalatenango", "Santa Ana", "Cabañas", "San Vicente", "Morazán"], view: "Preferible en zonas frescas y con buen drenaje.", note: "Altitud media a alta, 18–26 °C, lluvias moderadas y suelos sueltos sin encharcamiento." },
  { name: "Arroz Blanco", ids: [4], zones: ["La Paz", "Usulután", "San Miguel", "La Unión"], view: "Recomendado en zonas bajas con acceso confiable a agua.", note: "Altitud baja, 24–32 °C, lluvia abundante o riego controlado y suelos con buena retención." },
  { name: "Maicillo", ids: [12], zones: ["Cabañas", "San Vicente", "Usulután", "San Miguel", "Morazán"], view: "Cultivo rústico con buena adaptación a ambientes cálidos y secos.", note: "Altitud baja a media, 24–34 °C, tolerancia a lluvia irregular y suelos moderadamente drenados." },
  { name: "Tomate de Cocina", ids: [5], zones: ["Sonsonate", "La Libertad", "Cuscatlán", "Cabañas", "San Vicente"], view: "Apto en zonas con clima moderado y riego disponible.", note: "Altitud baja a media, 18–28 °C, riego regular y suelos francos-arenosos con drenaje rápido." },
  { name: "Chile Verde Dulce", ids: [6], zones: ["Ahuachapán", "Santa Ana", "La Libertad", "Cuscatlán", "San Miguel"], view: "Apto en áreas cálidas con manejo de humedad.", note: "Altitud baja a media, 20–30 °C, riego uniforme y suelo fértil con drenaje." },
  { name: "Loroco", ids: [7], zones: ["Ahuachapán", "Santa Ana", "Sonsonate", "La Libertad", "San Salvador"], view: "Se adapta a zonas templadas y sistemas con tutorado.", note: "Altitud baja a media, 22–28 °C, lluvias estacionales y suelos fértiles bien drenados." },
  { name: "Plátano Maduro o Verde", ids: [8], zones: ["La Libertad", "La Paz", "Usulután", "San Miguel", "La Unión"], view: "Cultivo apto en zonas cálidas y húmedas con protección al viento.", note: "Altitud baja, 24–30 °C, lluvia abundante y suelos profundos con drenaje." },
  { name: "Naranja", ids:  [9], zones: ["Ahuachapán", "Sonsonate", "La Libertad", "La Paz", "San Miguel"], view: "Apta en zonas cálidas con humedad moderada.", note: "Altitud baja a media, 22–30 °C, lluvia uniforme y suelos profundos bien drenados." },
  { name: "Café Oro", ids: [10], zones: ["Ahuachapán", "Santa Ana", "Chalatenango", "La Libertad", "San Salvador"], view: "Apto en elevaciones templadas con sombra y humedad suficiente.", note: "Altitud media a alta, 18–24 °C, lluvia abundante y suelos volcánicos profundos con drenaje." },
  { name: "Caña de Azúcar", ids: [11], zones: ["Sonsonate", "La Libertad", "La Paz", "Usulután", "San Miguel"], view: "Apta en zonas cálidas, planas o con pendiente suave.", note: "Altitud baja, 24–32 °C, riego o lluvia elevada y suelos profundos con drenaje moderado." },
];
const zones: Record<string, string> = {
  "Ahuachapán": "occidental", "Santa Ana": "occidental", "Sonsonate": "occidental", "La Libertad": "central", "Chalatenango": "norte", "San Salvador": "central", "Cuscatlán": "central", "La Paz": "costera", "Cabañas": "norte", "San Vicente": "central", "Usulután": "oriental", "San Miguel": "oriental", "Morazán": "oriental", "La Unión": "oriental",
};
const checklist: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: Mountain, title: "Suelo y pendiente", detail: "Revisa drenaje, erosión y fertilidad; solicita análisis de suelo." },
  { icon: Droplets, title: "Agua disponible", detail: "Identifica fuente y disponibilidad durante la canícula." },
  { icon: Sun, title: "Clima y calendario", detail: "Consulta fecha de siembra, lluvia local y variedad recomendada." },
  { icon: CheckCircle2, title: "Venta y manejo", detail: "Confirma comprador, costo de transporte, semilla e insumos antes de invertir." },
];

export default function Comparativa() {
  const [department, setDepartment] = useState("La Libertad");
  const [cropName, setCropName] = useState("Maíz Blanco");
  const crop = useMemo(() => crops.find((item) => item.name === cropName) ?? crops[0], [cropName]);
  const related = products.filter((product) => crop.ids.includes(product.id));
  const zone = zones[department];
  const zoneNote = zone === "oriental" || zone === "costera"
    ? "En el oriente y la franja costera, planifica para canícula y períodos secos: confirma agua disponible y fecha de siembra."
    : zone === "norte"
      ? "En la zona norte, considera lluvia local, pendiente y riesgo de erosión; adapta fechas y prácticas al terreno."
      : "Confirma lluvia, drenaje y microclima de tu parcela antes de escoger cultivo o variedad.";

  return <div className="mx-auto w-full max-w-7xl space-y-6">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><p className="text-sm font-semibold text-[#1B5E20]">Guía para El Salvador</p><h1 className="mt-1 text-2xl font-bold text-slate-800 md:text-3xl">Aptitud de cultivo</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Orientación inicial para elegir qué cultivar según tu zona y las condiciones de tu parcela.</p></div>
      <label className="w-full sm:max-w-sm"><span className="mb-2 block text-sm font-semibold text-slate-700">Departamento</span><select value={department} onChange={(event) => setDepartment(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm outline-none focus:border-[#1B5E20]">{departments.map((item) => <option key={item}>{item}</option>)}</select></label>
    </header>

    <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6"><p className="text-xs font-bold uppercase tracking-wide text-[#1B5E20]">Evaluar cultivo</p><label className="mt-3 block text-sm font-semibold text-slate-700">Cultivo<select value={cropName} onChange={(event) => setCropName(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-[#1B5E20]">{crops.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
        <div className="mt-5 flex items-start gap-3"><span className="rounded-xl bg-green-50 p-3 text-[#1B5E20]"><Sprout size={22}/></span><div><h2 className="font-bold text-slate-800">{crop.name} · {department}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{crop.view}</p><p className="mt-2 text-sm leading-6 text-slate-600">{zoneNote}</p></div></div>
        <div className="mt-4">
          <p className="text-sm font-semibold text-slate-700">Zonas aptas recomendables</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {crop.zones.map((zoneName) => <span key={zoneName} className="rounded-lg bg-green-50 px-3 py-1 text-sm font-semibold text-green-700">{zoneName}</span>)}
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">{crop.note}</p>
        </div>
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">La aptitud no se determina solo por departamento: verifica suelo, agua, pendiente y microclima de tu parcela.</p>
      </article>

      <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6"><p className="text-xs font-bold uppercase tracking-wide text-[#1B5E20]">Antes de sembrar</p><h2 className="mt-1 text-lg font-bold text-slate-800">Lista rápida para tu parcela</h2><div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {checklist.map(({ icon: Icon, title, detail }) => <div key={title} className="rounded-xl border border-slate-100 bg-slate-50 p-4"><div className="flex items-center gap-2 text-[#1B5E20]"><Icon size={18}/><h3 className="text-sm font-semibold text-slate-800">{title}</h3></div><p className="mt-2 text-sm leading-5 text-slate-600">{detail}</p></div>)}
      </div><p className="mt-4 text-xs leading-5 text-slate-500">Para una recomendación local, consulta la agencia de extensión CENTA de tu municipio. {related.length > 0 && <>Productos del catálogo relacionados: {related.map((item) => item.name).join(", ")}.</>}</p></article>
    </section>
    <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><h2 className="text-lg font-bold text-slate-800">Alternativas para comparar</h2><div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{crops.map((item) => <button key={item.name} onClick={() => setCropName(item.name)} className={`rounded-xl border p-4 text-left transition ${cropName === item.name ? "border-green-200 bg-green-50" : "border-slate-100 bg-slate-50 hover:bg-green-50"}`}><h3 className="font-semibold text-slate-800">{item.name}</h3><p className="mt-1 text-sm leading-5 text-slate-600">{item.note}</p></button>)}</div><p className="mt-4 text-xs text-slate-500">La evidencia nacional disponible advierte que la aptitud cambia con el clima: frijol y café son más sensibles; el sorgo puede ganar aptitud tierra adentro y perderla en la costa. Valida la decisión con asistencia técnica local.</p></section>
  </div>;
}

