import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/useAuth";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

function AdminVehicleImages() {
  const { id } = useParams();
  const { authFetch } = useAuth();
  const fileInputRef = useRef(null);

  const [vehicle, setVehicle] = useState(null);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [altText, setAltText] = useState("");
  const [makePrimary, setMakePrimary] = useState(false);

  const fetchData = useCallback(
    () =>
      Promise.all([authFetch(`/vehicles/${id}`), authFetch(`/vehicles/${id}/images`)]),
    [authFetch, id],
  );

  const load = async () => {
    try {
      const [vehicleResponse, imagesResponse] = await fetchData();
      setVehicle(vehicleResponse);
      setImages(imagesResponse ?? []);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchData()
      .then(([vehicleResponse, imagesResponse]) => {
        if (active) {
          setVehicle(vehicleResponse);
          setImages(imagesResponse ?? []);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    setNotice("");
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Formato no permitido. Usa JPEG, PNG, WEBP o AVIF.");
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("La imagen supera el tamaño máximo de 5 MB.");
      setSelectedFile(null);
      return;
    }
    setError("");
    setSelectedFile(file);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!selectedFile) {
      setError("Selecciona un archivo de imagen antes de subir.");
      return;
    }
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (altText.trim()) {
        formData.append("altText", altText.trim());
      }
      if (makePrimary) {
        formData.append("isPrimary", "true");
      }
      await authFetch(`/vehicles/${id}/images`, { method: "POST", body: formData });
      setNotice("Imagen subida y asociada correctamente.");
      setSelectedFile(null);
      setAltText("");
      setMakePrimary(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (image) => {
    setActionId(image.id);
    setError("");
    setNotice("");
    try {
      await authFetch(`/vehicles/${id}/images/${image.id}/primary`, { method: "PATCH" });
      setNotice("Imagen principal actualizada.");
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (image) => {
    if (!window.confirm("¿Eliminar esta imagen? También se borrará del almacenamiento.")) {
      return;
    }
    setActionId(image.id);
    setError("");
    setNotice("");
    try {
      await authFetch(`/vehicles/${id}/images/${image.id}`, { method: "DELETE" });
      setNotice("Imagen eliminada correctamente.");
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionId(null);
    }
  };

  const title = vehicle
    ? `${vehicle.brand?.name ?? ""} ${vehicle.model?.name ?? ""}`.trim()
    : "Vehículo";

  return (
    <AdminLayout
      title="Imágenes del vehículo"
      description={
        vehicle
          ? `${title} · ${vehicle.year} · Las imágenes se guardan en el almacenamiento del servidor y en la base de datos solo se conserva la referencia.`
          : "Gestión de galería, imagen principal y eliminación."
      }
      actions={
        <>
          <Link
            to={`/admin/vehiculos/${id}/editar`}
            className="inline-flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold transition"
          >
            <ImageIcon size={16} /> Editar datos
          </Link>
          <Link
            to="/admin/vehiculos"
            className="inline-flex items-center gap-2 text-slate-500 hover:text-brand-600 px-3 py-2.5 text-sm font-medium"
          >
            <ArrowLeft size={16} /> Volver
          </Link>
        </>
      }
    >
      {notice && (
        <div className="mb-5 flex items-start gap-2 text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-3 rounded-xl">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="mb-5 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
          <AlertCircle size={18} className="mt-0.5 shrink-0" /> <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleUpload}
        className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mb-6"
      >
        <h2 className="font-bold text-slate-800 mb-1 flex items-center gap-2">
          <Upload size={18} className="text-brand-600" /> Subir imagen
        </h2>
        <p className="text-xs text-slate-400 mb-4">
          JPEG, PNG, WEBP o AVIF. Máximo 5 MB por archivo. Hasta 12 imágenes por vehículo.
        </p>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Archivo *</label>
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_TYPES.join(",")}
              onChange={handleFileChange}
              className="w-full text-sm text-slate-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-brand-50 file:text-brand-700 file:text-sm file:font-semibold hover:file:bg-brand-100"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Texto alternativo
            </label>
            <input
              value={altText}
              onChange={(event) => setAltText(event.target.value)}
              maxLength={160}
              placeholder="Ej. Vista frontal"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={makePrimary}
              onChange={(event) => setMakePrimary(event.target.checked)}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Marcar como imagen principal
          </label>

          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition"
          >
            {uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
            {uploading ? "Subiendo…" : "Subir imagen"}
          </button>
        </div>
      </form>

      <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-800">Galería</h2>
          <span className="text-xs text-slate-400">{images.length} imagen(es)</span>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400 py-8 text-center">
            <Loader2 className="animate-spin inline" size={18} /> Cargando imágenes…
          </p>
        ) : images.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">
            Este vehículo todavía no tiene imágenes.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {images.map((image) => (
              <div
                key={image.id}
                className={`rounded-xl overflow-hidden border ${
                  image.isPrimary ? "border-brand-500 ring-2 ring-brand-500/20" : "border-slate-200"
                }`}
              >
                <img
                  src={image.url}
                  alt={image.altText ?? ""}
                  className="w-full h-32 object-cover bg-slate-100"
                />
                <div className="p-2 space-y-1.5">
                  <p className="text-xs text-slate-500 truncate">
                    {image.altText || "Sin texto alternativo"}
                  </p>
                  <div className="flex items-center gap-1">
                    {image.isPrimary ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 bg-brand-50 px-2 py-1 rounded">
                        <Star size={12} fill="currentColor" /> Principal
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(image)}
                        disabled={actionId === image.id}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand-700 bg-slate-100 hover:bg-brand-50 px-2 py-1 rounded disabled:opacity-50"
                      >
                        {actionId === image.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Star size={12} />
                        )}
                        Hacer principal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(image)}
                      disabled={actionId === image.id}
                      className="ml-auto p-1.5 rounded text-red-600 hover:bg-red-50 disabled:opacity-50"
                      title="Eliminar imagen"
                    >
                      {actionId === image.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AdminLayout>
  );
}

export default AdminVehicleImages;
