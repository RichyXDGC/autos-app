export const BODY_TYPES = [
  { value: "SEDAN", label: "Sedán" },
  { value: "HATCHBACK", label: "Hatchback" },
  { value: "SUV", label: "SUV" },
  { value: "PICKUP", label: "Pickup" },
  { value: "COUPE", label: "Coupé" },
  { value: "VAN", label: "Van" },
  { value: "WAGON", label: "Familiar" },
  { value: "CONVERTIBLE", label: "Convertible" },
  { value: "OTHER", label: "Otro" },
];

export const FUEL_TYPES = [
  { value: "GASOLINE", label: "Gasolina" },
  { value: "DIESEL", label: "Diésel" },
  { value: "ELECTRIC", label: "Eléctrico" },
  { value: "HYBRID", label: "Híbrido" },
  { value: "PLUG_IN_HYBRID", label: "Híbrido enchufable" },
  { value: "LPG", label: "GLP" },
  { value: "CNG", label: "GNC" },
  { value: "OTHER", label: "Otro" },
];

export const TRANSMISSIONS = [
  { value: "MANUAL", label: "Manual" },
  { value: "AUTOMATIC", label: "Automático" },
  { value: "CVT", label: "CVT" },
  { value: "DUAL_CLUTCH", label: "Doble embrague" },
  { value: "OTHER", label: "Otro" },
];

export const CONDITIONS = [
  { value: "NEW", label: "Nuevo" },
  { value: "USED", label: "Usado" },
];

export const VEHICLE_STATUSES = [
  { value: "DRAFT", label: "Borrador" },
  { value: "AVAILABLE", label: "Disponible" },
  { value: "RESERVED", label: "Reservado" },
  { value: "SOLD", label: "Vendido" },
  { value: "ARCHIVED", label: "Archivado" },
];

export const STATUS_STYLES = {
  DRAFT: "bg-slate-100 text-slate-600 border-slate-200",
  AVAILABLE: "bg-green-50 text-green-700 border-green-200",
  RESERVED: "bg-amber-50 text-amber-700 border-amber-200",
  SOLD: "bg-brand-50 text-brand-700 border-brand-200",
  ARCHIVED: "bg-slate-100 text-slate-500 border-slate-200",
};

export const SORT_OPTIONS = [
  { value: "newest", label: "Más recientes" },
  { value: "oldest", label: "Más antiguos" },
  { value: "price_asc", label: "Precio: menor a mayor" },
  { value: "price_desc", label: "Precio: mayor a menor" },
  { value: "year_desc", label: "Año: más nuevos" },
  { value: "year_asc", label: "Año: más antiguos" },
  { value: "featured", label: "Destacados" },
];

export function labelOf(options, value) {
  return options.find((option) => option.value === value)?.label ?? value ?? "";
}

export function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return "Bs 0";
  }
  return new Intl.NumberFormat("es-BO", {
    style: "currency",
    currency: "BOB",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return "0";
  }
  return new Intl.NumberFormat("es-BO").format(amount);
}

export function formatDate(value) {
  if (!value) {
    return "—";
  }
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

/** Normaliza un vehículo de la API (o un favorito antiguo) para las tarjetas. */
export function normalizeVehicleCard(vehicle) {
  return {
    id: vehicle.id,
    slug: vehicle.slug ?? vehicle.id,
    brandName: vehicle.brand?.name ?? vehicle.marca ?? "",
    modelName: vehicle.model?.name ?? vehicle.modelo ?? "",
    year: vehicle.year ?? vehicle.año ?? "—",
    price: Number(vehicle.price ?? vehicle.precio ?? 0),
    currency: vehicle.currency ?? "BOB",
    bodyType: vehicle.bodyType,
    bodyTypeLabel: vehicle.bodyType
      ? labelOf(BODY_TYPES, vehicle.bodyType)
      : (vehicle.tipo ?? ""),
    fuelTypeLabel: vehicle.fuelType
      ? labelOf(FUEL_TYPES, vehicle.fuelType)
      : (vehicle.combustible ?? ""),
    transmissionLabel: vehicle.transmission ? labelOf(TRANSMISSIONS, vehicle.transmission) : "",
    conditionLabel: vehicle.condition ? labelOf(CONDITIONS, vehicle.condition) : "",
    mileageKm: Number(vehicle.mileageKm ?? vehicle.km ?? 0),
    imageUrl: vehicle.primaryImage?.url ?? vehicle.imagen ?? null,
    featured: Boolean(vehicle.featured),
    status: vehicle.status,
  };
}
