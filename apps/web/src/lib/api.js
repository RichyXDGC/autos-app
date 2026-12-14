export const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

/**
 * Error normalizado de la API. Conserva el status HTTP y el cuerpo para que
 * las pantallas puedan reaccionar (401, 403, 429, etc.) sin filtrar detalles.
 */
export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

const DEFAULT_MESSAGES = {
  0: "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.",
  400: "Los datos enviados no son válidos.",
  401: "Correo o contraseña incorrectos.",
  403: "No tienes permisos para realizar esta acción.",
  409: "Ya existe una cuenta con ese correo.",
  429: "Demasiados intentos. Espera un momento antes de volver a intentarlo.",
  500: "Ocurrió un error inesperado. Inténtalo más tarde.",
  503: "El servicio no está disponible en este momento.",
};

function extractMessage(payload) {
  if (!payload) {
    return null;
  }
  if (Array.isArray(payload.message)) {
    return payload.message.join(" ");
  }
  if (typeof payload.message === "string" && payload.message.trim()) {
    return payload.message;
  }
  return null;
}

/**
 * Cliente HTTP mínimo. Las peticiones incluyen cookies (refresh token HttpOnly)
 * y nunca guardan tokens en localStorage.
 */
export async function apiRequest(path, { method = "GET", body, token, signal } = {}) {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = {};
  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw error;
    }
    throw new ApiError(DEFAULT_MESSAGES[0], 0);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    throw new ApiError(
      extractMessage(payload) ?? DEFAULT_MESSAGES[response.status] ?? DEFAULT_MESSAGES[500],
      response.status,
      payload,
    );
  }

  return payload;
}
