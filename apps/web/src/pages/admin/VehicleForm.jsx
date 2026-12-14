import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Image as ImageIcon, Loader2, Save } from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/useAuth";
import {
  BODY_TYPES,
  CONDITIONS,
  FUEL_TYPES,
  TRANSMISSIONS,
  VEHICLE_STATUSES,
} from "../../lib/vehicleOptions";

const currentYear = new Date().getFullYear();

const EMPTY_FORM = {
  modelId: "",
  year: String(currentYear),
  price: "",
  purchasePrice: "",
  mileageKm: "0",
  condition: "USED",
  bodyType: "SEDAN",
  fuelType: "GASOLINE",
  transmission: "MANUAL",
  color: "",
  doors: "",
  seats: "",
  engineDisplacementCc: "",
  powerHp: "",
  vin: "",
  description: "",
  status: "DRAFT",
  featured: false,
};

const inputClass =
  "w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 text-sm bg-white";
const labelClass = "block text-sm font-medium text-slate-700 mb-1";
const errorClass = "text-xs text-red-600 mt-1";

function Field({ label, error, children, hint }) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
      {error && <p className={errorClass}>{error}</p>}
    </div>
  );
}

function VehicleForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { authFetch, hasRole } = useAuth();
  const isAdmin = hasRole("Administrador");

  const [form, setForm] = useState(EMPTY_FORM);
  const [brandId, setBrandId] = useState("");
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loadedId, setLoadedId] = useState(isEdit ? null : "new");
  const [saving, setSaving] = useState(false);
  const loading = isEdit && loadedId !== id;

  useEffect(() => {
    let active = true;
    authFetch("/brands")
      .then((response) => {
        if (active) {
          setBrands(response?.items ?? []);
        }
      })
      .catch((requestError) => {
        if (active) {
          setServerError(requestError.message);
        }
      });
    return () => {
      active = false;
    };
  }, [authFetch]);

  useEffect(() => {
    if (!brandId) {
      return undefined;
    }
    let active = true;
    authFetch(`/vehicle-models?brandId=${encodeURIComponent(brandId)}`)
      .then((response) => {
        if (active) {
          setModels(response?.items ?? []);
        }
      })
      .catch(() => {
        if (active) {
          setModels([]);
        }
      });
    return () => {
      active = false;
    };
  }, [authFetch, brandId]);

  useEffect(() => {
    if (!isEdit) {
      return undefined;
    }
    let active = true;
    authFetch(`/vehicles/${id}`)
      .then((vehicle) => {
        if (!active) {
          return;
        }
        setForm({
          modelId: vehicle.modelId ?? vehicle.model?.id ?? "",
          year: String(vehicle.year ?? currentYear),
          price: String(vehicle.price ?? ""),
          purchasePrice: vehicle.purchasePrice != null ? String(vehicle.purchasePrice) : "",
          mileageKm: String(vehicle.mileageKm ?? 0),
          condition: vehicle.condition ?? "USED",
          bodyType: vehicle.bodyType ?? "SEDAN",
          fuelType: vehicle.fuelType ?? "GASOLINE",
          transmission: vehicle.transmission ?? "MANUAL",
          color: vehicle.color ?? "",
          doors: vehicle.doors != null ? String(vehicle.doors) : "",
          seats: vehicle.seats != null ? String(vehicle.seats) : "",
          engineDisplacementCc:
            vehicle.engineDisplacementCc != null ? String(vehicle.engineDisplacementCc) : "",
          powerHp: vehicle.powerHp != null ? String(vehicle.powerHp) : "",
          vin: vehicle.vin ?? "",
          description: vehicle.description ?? "",
          status: vehicle.status ?? "DRAFT",
          featured: Boolean(vehicle.featured),
        });
        setBrandId(vehicle.brand?.id ?? "");
      })
      .catch((requestError) => {
        if (active) {
          setServerError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoadedId(id);
        }
      });
    return () => {
      active = false;
    };
  }, [authFetch, id, isEdit]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setServerError("");
  };

  const handleBrandChange = (event) => {
    setBrandId(event.target.value);
    setModels([]);
    setForm((current) => ({ ...current, modelId: "" }));
    setErrors((current) => ({ ...current, modelId: undefined }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!brandId) nextErrors.brandId = "Selecciona una marca.";
    if (!form.modelId) nextErrors.modelId = "Selecciona un modelo.";

    const year = Number(form.year);
    if (!Number.isInteger(year) || year < 1950 || year > currentYear + 1) {
      nextErrors.year = `El año debe estar entre 1950 y ${currentYear + 1}.`;
    }

    const price = Number(form.price);
    if (!Number.isFinite(price) || price <= 0) {
      nextErrors.price = "El precio de venta debe ser mayor a 0.";
    }

    if (form.purchasePrice !== "") {
      const purchase = Number(form.purchasePrice);
      if (!Number.isFinite(purchase) || purchase <= 0) {
        nextErrors.purchasePrice = "El precio de compra debe ser mayor a 0 o quedar vacío.";
      }
    }

    const mileage = Number(form.mileageKm);
    if (!Number.isInteger(mileage) || mileage < 0) {
      nextErrors.mileageKm = "El kilometraje debe ser un entero no negativo.";
    }

    if (form.vin.trim() && !/^[A-HJ-NPR-Z0-9]{17}$/.test(form.vin.trim().toUpperCase())) {
      nextErrors.vin = "El VIN debe tener 17 caracteres (sin I, O ni Q).";
    }

    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      modelId: form.modelId,
      year: Number(form.year),
      price: Number(form.price),
      purchasePrice: form.purchasePrice === "" ? null : Number(form.purchasePrice),
      mileageKm: Number(form.mileageKm),
      condition: form.condition,
      bodyType: form.bodyType,
      fuelType: form.fuelType,
      transmission: form.transmission,
      color: form.color.trim() || null,
      doors: form.doors === "" ? null : Number(form.doors),
      seats: form.seats === "" ? null : Number(form.seats),
      engineDisplacementCc:
        form.engineDisplacementCc === "" ? null : Number(form.engineDisplacementCc),
      powerHp: form.powerHp === "" ? null : Number(form.powerHp),
      vin: form.vin.trim() ? form.vin.trim().toUpperCase() : null,
      description: form.description.trim() || null,
      status: form.status,
      featured: form.featured,
    };

    setSaving(true);
    setServerError("");
    try {
      await authFetch(isEdit ? `/vehicles/${id}` : "/vehicles", {
        method: isEdit ? "PATCH" : "POST",
        body: payload,
      });
      navigate("/admin/vehiculos", {
        state: {
          notice: isEdit
            ? "Vehículo actualizado correctamente."
            : "Vehículo registrado correctamente.",
        },
      });
    } catch (requestError) {
      setServerError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title={isEdit ? "Editar vehículo" : "Registrar vehículo"}
      description="Los campos con * son obligatorios. Los precios se guardan en bolivianos (BOB)."
      actions={
        <>
          {isEdit && (
            <Link
              to={`/admin/vehiculos/${id}/imagenes`}
              className="inline-flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold transition"
            >
              <ImageIcon size={16} /> Imágenes
            </Link>
          )}
          <Link
            to="/admin/vehiculos"
            className="inline-flex items-center gap-2 text-slate-500 hover:text-brand-600 px-3 py-2.5 text-sm font-medium"
          >
            <ArrowLeft size={16} /> Volver
          </Link>
        </>
      }
    >
      {serverError && (
        <div className="mb-5 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-400">
          <Loader2 className="animate-spin inline" size={22} /> Cargando vehículo…
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7 space-y-8"
          noValidate
        >
          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400 mb-4">
              Identificación
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Field label="Marca *" error={errors.brandId}>
                <select value={brandId} onChange={handleBrandChange} className={inputClass}>
                  <option value="">Selecciona una marca</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Modelo *" error={errors.modelId}>
                <select
                  name="modelId"
                  value={form.modelId}
                  onChange={handleChange}
                  className={inputClass}
                  disabled={!brandId}
                >
                  <option value="">{brandId ? "Selecciona un modelo" : "Elige una marca"}</option>
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Año *" error={errors.year}>
                <input
                  type="number"
                  name="year"
                  min="1950"
                  max={currentYear + 1}
                  value={form.year}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>

              <Field label="VIN" error={errors.vin} hint="17 caracteres. Opcional y único.">
                <input
                  name="vin"
                  value={form.vin}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      vin: event.target.value.toUpperCase().slice(0, 17),
                    }))
                  }
                  maxLength={17}
                  placeholder="1HGCM82633A123456"
                  className={`${inputClass} font-mono`}
                />
              </Field>

              <Field label="Color">
                <input
                  name="color"
                  value={form.color}
                  onChange={handleChange}
                  maxLength={40}
                  placeholder="Blanco"
                  className={inputClass}
                />
              </Field>

              <Field label="Condición">
                <select
                  name="condition"
                  value={form.condition}
                  onChange={handleChange}
                  className={inputClass}
                >
                  {CONDITIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400 mb-4">
              Precios y disponibilidad
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="Precio de venta (BOB) *" error={errors.price}>
                <input
                  type="number"
                  name="price"
                  min="0.01"
                  step="0.01"
                  value={form.price}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Precio de compra (BOB)" error={errors.purchasePrice}>
                <input
                  type="number"
                  name="purchasePrice"
                  min="0.01"
                  step="0.01"
                  value={form.purchasePrice}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Kilometraje *" error={errors.mileageKm}>
                <input
                  type="number"
                  name="mileageKm"
                  min="0"
                  value={form.mileageKm}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Estado">
                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  className={inputClass}
                >
                  {VEHICLE_STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="mt-4 inline-flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                name="featured"
                checked={form.featured}
                onChange={handleChange}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Destacar en el catálogo
            </label>
          </section>

          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400 mb-4">
              Especificaciones
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Field label="Tipo de vehículo *">
                <select
                  name="bodyType"
                  value={form.bodyType}
                  onChange={handleChange}
                  className={inputClass}
                >
                  {BODY_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Combustible *">
                <select
                  name="fuelType"
                  value={form.fuelType}
                  onChange={handleChange}
                  className={inputClass}
                >
                  {FUEL_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Transmisión *">
                <select
                  name="transmission"
                  value={form.transmission}
                  onChange={handleChange}
                  className={inputClass}
                >
                  {TRANSMISSIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Puertas">
                <input
                  type="number"
                  name="doors"
                  min="1"
                  max="9"
                  value={form.doors}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Asientos">
                <input
                  type="number"
                  name="seats"
                  min="1"
                  max="60"
                  value={form.seats}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Cilindraje (cc)">
                <input
                  type="number"
                  name="engineDisplacementCc"
                  min="50"
                  value={form.engineDisplacementCc}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>

              <Field label="Potencia (HP)">
                <input
                  type="number"
                  name="powerHp"
                  min="1"
                  value={form.powerHp}
                  onChange={handleChange}
                  className={inputClass}
                />
              </Field>
            </div>
          </section>

          <section>
            <Field label="Descripción">
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={4}
                maxLength={5000}
                placeholder="Detalles, historial de mantenimiento, extras…"
                className={inputClass}
              />
            </Field>
          </section>

          {!isAdmin && (
            <p className="text-xs text-slate-400">
              Un administrador puede eliminar o restaurar vehículos. Como vendedor puedes registrar
              y editar el inventario.
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-end border-t border-slate-100 pt-5">
            <Link
              to="/admin/vehiculos"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 disabled:opacity-60 text-white px-6 py-2.5 rounded-xl font-semibold text-sm transition"
            >
              {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
              {saving ? "Guardando…" : isEdit ? "Guardar cambios" : "Registrar vehículo"}
            </button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
}

export default VehicleForm;
