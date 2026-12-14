import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/useAuth";

const inputClass =
  "w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500";

const EMPTY_BRAND = { name: "", logoUrl: "", description: "", isActive: true };
const EMPTY_MODEL = { name: "", description: "", isActive: true };

function InlineForm({ title, fields, values, onChange, onSubmit, onCancel, saving, submitLabel }) {
  return (
    <form
      onSubmit={onSubmit}
      className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-700">{title}</h3>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
          aria-label="Cancelar"
        >
          <X size={16} />
        </button>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {fields.map((field) => (
          <div key={field.name} className={field.full ? "sm:col-span-2 lg:col-span-3" : ""}>
            <label className="block text-xs font-medium text-slate-600 mb-1">{field.label}</label>
            {field.type === "textarea" ? (
              <textarea
                rows={2}
                value={values[field.name] ?? ""}
                onChange={(event) => onChange(field.name, event.target.value)}
                className={inputClass}
                maxLength={field.maxLength}
              />
            ) : field.type === "checkbox" ? (
              <label className="inline-flex items-center gap-2 text-sm text-slate-600 mt-1">
                <input
                  type="checkbox"
                  checked={Boolean(values[field.name])}
                  onChange={(event) => onChange(field.name, event.target.checked)}
                  className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                {field.checkboxLabel ?? "Activo"}
              </label>
            ) : (
              <input
                type={field.type ?? "text"}
                value={values[field.name] ?? ""}
                onChange={(event) => onChange(field.name, event.target.value)}
                className={inputClass}
                maxLength={field.maxLength}
                placeholder={field.placeholder}
              />
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-sm font-semibold"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          {saving ? "Guardando…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function AdminBrands() {
  const { authFetch } = useAuth();
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [selectedBrandId, setSelectedBrandId] = useState("");
  const [loadingBrands, setLoadingBrands] = useState(true);
  const [loadingModels, setLoadingModels] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const [brandForm, setBrandForm] = useState(null);
  const [brandValues, setBrandValues] = useState(EMPTY_BRAND);
  const [modelForm, setModelForm] = useState(null);
  const [modelValues, setModelValues] = useState(EMPTY_MODEL);

  const fetchBrands = useCallback(
    () => authFetch("/brands?includeDeleted=true"),
    [authFetch],
  );

  const loadBrands = async () => {
    try {
      const response = await fetchBrands();
      setBrands(response?.items ?? []);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
      setBrands([]);
    } finally {
      setLoadingBrands(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchBrands()
      .then((response) => {
        if (active) {
          setBrands(response?.items ?? []);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
          setBrands([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingBrands(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fetchBrands]);

  const fetchModels = useCallback(
    (brandId) =>
      authFetch(`/vehicle-models?brandId=${encodeURIComponent(brandId)}&includeDeleted=true`),
    [authFetch],
  );

  const loadModels = async (brandId) => {
    if (!brandId) {
      return;
    }
    try {
      const response = await fetchModels(brandId);
      setModels(response?.items ?? []);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
      setModels([]);
    } finally {
      setLoadingModels(false);
    }
  };

  useEffect(() => {
    if (!selectedBrandId) {
      return undefined;
    }
    let active = true;
    fetchModels(selectedBrandId)
      .then((response) => {
        if (active) {
          setModels(response?.items ?? []);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
          setModels([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingModels(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fetchModels, selectedBrandId]);

  const selectedBrand = brands.find((brand) => brand.id === selectedBrandId) ?? null;

  const selectBrand = (brandId) => {
    setSelectedBrandId(brandId);
    setModels([]);
    setModelForm(null);
  };

  const openCreateBrand = () => {
    setBrandForm({ mode: "create" });
    setBrandValues(EMPTY_BRAND);
    setNotice("");
  };

  const openEditBrand = (brand) => {
    setBrandForm({ mode: "edit", id: brand.id });
    setBrandValues({
      name: brand.name ?? "",
      logoUrl: brand.logoUrl ?? "",
      description: brand.description ?? "",
      isActive: brand.isActive,
    });
    setNotice("");
  };

  const submitBrand = async (event) => {
    event.preventDefault();
    if (!brandValues.name.trim()) {
      setError("El nombre de la marca es obligatorio.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: brandValues.name.trim(),
        logoUrl: brandValues.logoUrl.trim() || null,
        description: brandValues.description.trim() || null,
        isActive: brandValues.isActive,
      };
      if (brandForm.mode === "edit") {
        await authFetch(`/brands/${brandForm.id}`, { method: "PATCH", body: payload });
        setNotice("Marca actualizada correctamente.");
        if (selectedBrandId === brandForm.id) {
          setSelectedBrandId("");
        }
      } else {
        await authFetch("/brands", { method: "POST", body: payload });
        setNotice("Marca creada correctamente.");
      }
      setBrandForm(null);
      await loadBrands();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteBrand = async (brand) => {
    if (!window.confirm(`¿Eliminar lógicamente la marca "${brand.name}"?`)) {
      return;
    }
    setError("");
    try {
      await authFetch(`/brands/${brand.id}`, { method: "DELETE" });
      setNotice("Marca eliminada correctamente.");
      await loadBrands();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const restoreBrand = async (brand) => {
    setError("");
    try {
      await authFetch(`/brands/${brand.id}/restore`, { method: "POST" });
      setNotice("Marca restaurada correctamente.");
      await loadBrands();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const openCreateModel = () => {
    if (!selectedBrandId) {
      setError("Selecciona una marca para agregar un modelo.");
      return;
    }
    setModelForm({ mode: "create" });
    setModelValues(EMPTY_MODEL);
    setNotice("");
  };

  const openEditModel = (model) => {
    setModelForm({ mode: "edit", id: model.id });
    setModelValues({
      name: model.name ?? "",
      description: model.description ?? "",
      isActive: model.isActive,
    });
    setNotice("");
  };

  const submitModel = async (event) => {
    event.preventDefault();
    if (!selectedBrandId) {
      setError("Selecciona una marca.");
      return;
    }
    if (!modelValues.name.trim()) {
      setError("El nombre del modelo es obligatorio.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: modelValues.name.trim(),
        description: modelValues.description.trim() || null,
        isActive: modelValues.isActive,
      };
      if (modelForm.mode === "edit") {
        await authFetch(`/vehicle-models/${modelForm.id}`, { method: "PATCH", body: payload });
        setNotice("Modelo actualizado correctamente.");
      } else {
        await authFetch("/vehicle-models", {
          method: "POST",
          body: { ...payload, brandId: selectedBrandId },
        });
        setNotice("Modelo creado correctamente.");
      }
      setModelForm(null);
      await loadModels(selectedBrandId);
      await loadBrands();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteModel = async (model) => {
    if (!window.confirm(`¿Eliminar lógicamente el modelo "${model.name}"?`)) {
      return;
    }
    setError("");
    try {
      await authFetch(`/vehicle-models/${model.id}`, { method: "DELETE" });
      setNotice("Modelo eliminado correctamente.");
      await loadModels(selectedBrandId);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const restoreModel = async (model) => {
    setError("");
    try {
      await authFetch(`/vehicle-models/${model.id}/restore`, { method: "POST" });
      setNotice("Modelo restaurado correctamente.");
      await loadModels(selectedBrandId);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <AdminLayout
      title="Marcas y modelos"
      description="Solo los administradores gestionan el catálogo base. Las eliminaciones son lógicas y restaurables."
      actions={
        <button
          type="button"
          onClick={openCreateBrand}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition"
        >
          <Plus size={18} /> Nueva marca
        </button>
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

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <Tag size={18} className="text-brand-600" /> Marcas
            </h2>
            <span className="text-xs text-slate-400">{brands.length} registradas</span>
          </div>

          {brandForm && (
            <InlineForm
              title={brandForm.mode === "edit" ? "Editar marca" : "Nueva marca"}
              fields={[
                { name: "name", label: "Nombre *", maxLength: 80 },
                {
                  name: "logoUrl",
                  label: "Logo (URL HTTPS)",
                  placeholder: "https://…",
                  maxLength: 2048,
                },
                { name: "description", label: "Descripción", type: "textarea", full: true },
                { name: "isActive", label: "Estado", type: "checkbox", checkboxLabel: "Activa" },
              ]}
              values={brandValues}
              onChange={(name, value) =>
                setBrandValues((current) => ({ ...current, [name]: value }))
              }
              onSubmit={submitBrand}
              onCancel={() => setBrandForm(null)}
              saving={saving}
              submitLabel={brandForm.mode === "edit" ? "Guardar cambios" : "Crear marca"}
            />
          )}

          {loadingBrands ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              <Loader2 className="animate-spin inline" size={18} /> Cargando marcas…
            </p>
          ) : brands.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Aún no hay marcas.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {brands.map((brand) => (
                <li
                  key={brand.id}
                  className={`py-3 flex items-center gap-2 ${
                    brand.deletedAt ? "opacity-60" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectBrand(brand.id)}
                    className={`flex-1 text-left min-w-0 ${
                      selectedBrandId === brand.id ? "text-brand-700" : "text-slate-800"
                    }`}
                  >
                    <p className="font-semibold truncate flex items-center gap-2">
                      {brand.name}
                      {!brand.isActive && !brand.deletedAt && (
                        <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                          Inactiva
                        </span>
                      )}
                      {brand.deletedAt && (
                        <span className="text-[10px] font-bold uppercase bg-red-50 text-red-600 px-1.5 py-0.5 rounded">
                          Eliminada
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-400">
                      {brand.modelsCount} modelo(s) · {brand.slug}
                    </p>
                  </button>

                  <div className="flex items-center gap-1">
                    {!brand.deletedAt && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditBrand(brand)}
                          className="p-2 rounded-lg text-brand-600 hover:bg-brand-50"
                          title="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBrand(brand)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                          title="Eliminar"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                    {brand.deletedAt && (
                      <button
                        type="button"
                        onClick={() => restoreBrand(brand)}
                        className="p-2 rounded-lg text-green-700 hover:bg-green-50"
                        title="Restaurar"
                      >
                        <RefreshCw size={15} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-slate-800">
              Modelos {selectedBrand ? `de ${selectedBrand.name}` : ""}
            </h2>
            <button
              type="button"
              onClick={openCreateModel}
              disabled={!selectedBrandId || Boolean(selectedBrand?.deletedAt)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 disabled:opacity-50 px-2.5 py-1.5 rounded-lg"
            >
              <Plus size={14} /> Nuevo modelo
            </button>
          </div>

          {!selectedBrandId ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              Selecciona una marca de la lista para ver y gestionar sus modelos.
            </p>
          ) : (
            <>
              {modelForm && (
                <InlineForm
                  title={modelForm.mode === "edit" ? "Editar modelo" : "Nuevo modelo"}
                  fields={[
                    { name: "name", label: "Nombre *", maxLength: 100 },
                    { name: "description", label: "Descripción", type: "textarea", full: true },
                    {
                      name: "isActive",
                      label: "Estado",
                      type: "checkbox",
                      checkboxLabel: "Activo",
                    },
                  ]}
                  values={modelValues}
                  onChange={(name, value) =>
                    setModelValues((current) => ({ ...current, [name]: value }))
                  }
                  onSubmit={submitModel}
                  onCancel={() => setModelForm(null)}
                  saving={saving}
                  submitLabel={modelForm.mode === "edit" ? "Guardar cambios" : "Crear modelo"}
                />
              )}

              {loadingModels ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  <Loader2 className="animate-spin inline" size={18} /> Cargando modelos…
                </p>
              ) : models.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Esta marca aún no tiene modelos.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {models.map((model) => (
                    <li
                      key={model.id}
                      className={`py-3 flex items-center gap-2 ${
                        model.deletedAt ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800 truncate flex items-center gap-2">
                          {model.name}
                          {!model.isActive && !model.deletedAt && (
                            <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                              Inactivo
                            </span>
                          )}
                          {model.deletedAt && (
                            <span className="text-[10px] font-bold uppercase bg-red-50 text-red-600 px-1.5 py-0.5 rounded">
                              Eliminado
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-400">
                          {model.vehiclesCount} vehículo(s) · {model.slug}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        {!model.deletedAt && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModel(model)}
                              className="p-2 rounded-lg text-brand-600 hover:bg-brand-50"
                              title="Editar"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteModel(model)}
                              className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                              title="Eliminar"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                        {model.deletedAt && (
                          <button
                            type="button"
                            onClick={() => restoreModel(model)}
                            className="p-2 rounded-lg text-green-700 hover:bg-green-50"
                            title="Restaurar"
                          >
                            <RefreshCw size={15} />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}

export default AdminBrands;
