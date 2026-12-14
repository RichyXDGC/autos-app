import { useEffect, useState } from "react";
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/useAuth";
import { API_BASE } from "../../lib/api";
import { VEHICLE_STATUSES } from "../../lib/vehicleOptions";

const controlClass =
  "w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500";

function AdminReports() {
  const { authFetch, accessToken, refreshSession, hasRole } = useAuth();
  const isAdmin = hasRole("Administrador");

  const [reportType, setReportType] = useState("vehicles");
  const [brandId, setBrandId] = useState("");
  const [status, setStatus] = useState("");
  const [includeDeleted, setIncludeDeleted] = useState(false);

  const [brands, setBrands] = useState([]);
  const [pdfUrl, setPdfUrl] = useState("");
  const [filename, setFilename] = useState("reporte.pdf");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    authFetch("/brands")
      .then((response) => {
        if (active) {
          setBrands(response?.items ?? []);
        }
      })
      .catch(() => {
        if (active) {
          setBrands([]);
        }
      });
    return () => {
      active = false;
    };
  }, [authFetch]);

  // Libera el Blob anterior al regenerar y al desmontar la pantalla.
  useEffect(() => {
    if (!pdfUrl) {
      return undefined;
    }
    return () => URL.revokeObjectURL(pdfUrl);
  }, [pdfUrl]);

  const buildPath = () => {
    const params = new URLSearchParams();
    if (reportType === "vehicles") {
      if (brandId) params.set("brandId", brandId);
      if (status) params.set("status", status);
      if (includeDeleted) params.set("includeDeleted", "true");
    }
    const base =
      reportType === "vehicles" ? "/reports/vehicles/pdf" : "/reports/audit/pdf";
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  };

  const loadPdf = async () => {
    setLoading(true);
    setError("");
    const path = buildPath();

    const request = (token) =>
      fetch(`${API_BASE}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });

    try {
      let response = await request(accessToken);
      if (response.status === 401) {
        const session = await refreshSession();
        response = await request(session.accessToken);
      }

      if (!response.ok) {
        let message = "No se pudo generar el PDF.";
        try {
          const payload = await response.json();
          if (typeof payload?.message === "string") {
            message = payload.message;
          } else if (Array.isArray(payload?.message)) {
            message = payload.message.join(" ");
          }
        } catch {
          // Respuesta sin JSON: se conserva el mensaje genérico.
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      setPdfUrl(URL.createObjectURL(blob));
      setFilename(
        reportType === "vehicles" ? "inventario-vehiculos.pdf" : "accesos-auditoria.pdf",
      );
    } catch (requestError) {
      setError(requestError.message || "No se pudo generar el PDF.");
    } finally {
      setLoading(false);
    }
  };

  const changeType = (value) => {
    setReportType(value);
    setError("");
  };

  return (
    <AdminLayout
      title="Reportes PDF"
      description="Genera reportes en memoria con pdfkit y previsualízalos sin salir del panel."
    >
      <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mb-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="report-type">
              Tipo de reporte
            </label>
            <select
              id="report-type"
              value={reportType}
              onChange={(event) => changeType(event.target.value)}
              className={controlClass}
            >
              <option value="vehicles">Inventario de Vehículos</option>
              {isAdmin && <option value="audit">Registro de Accesos / Auditoría</option>}
            </select>
          </div>

          {reportType === "vehicles" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="report-brand">
                  Marca
                </label>
                <select
                  id="report-brand"
                  value={brandId}
                  onChange={(event) => setBrandId(event.target.value)}
                  className={controlClass}
                >
                  <option value="">Todas las marcas</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="report-status">
                  Estado
                </label>
                <select
                  id="report-status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className={controlClass}
                >
                  <option value="">Todos los estados</option>
                  {VEHICLE_STATUSES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <label className="inline-flex items-center gap-2 text-sm text-slate-600 pb-2">
                  <input
                    type="checkbox"
                    checked={includeDeleted}
                    onChange={(event) => setIncludeDeleted(event.target.checked)}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  Incluir eliminados lógicamente
                </label>
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={loadPdf}
            disabled={loading}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 disabled:opacity-60 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <FileText size={18} />
            )}
            {loading ? "Generando PDF…" : "Previsualizar PDF"}
          </button>

          {pdfUrl && (
            <>
              <a
                href={pdfUrl}
                download={filename}
                className="inline-flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold transition"
              >
                <Download size={18} /> Descargar PDF
              </a>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold transition"
              >
                <ExternalLink size={18} /> Abrir en nueva pestaña
              </a>
            </>
          )}
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-2 sm:p-4">
        {pdfUrl ? (
          <iframe
            src={pdfUrl}
            title="Previsualización del reporte PDF"
            className="w-full h-[70vh] min-h-[420px] rounded-xl border border-slate-200 bg-slate-50"
          />
        ) : (
          <div className="h-[50vh] min-h-[320px] flex flex-col items-center justify-center gap-3 text-slate-400">
            <RefreshCw size={26} />
            <p className="text-sm text-center px-6">
              Elige el tipo de reporte y pulsa «Previsualizar PDF» para verlo aquí mismo.
            </p>
          </div>
        )}
      </section>
    </AdminLayout>
  );
}

export default AdminReports;
