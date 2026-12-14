import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { apiRequest } from "../lib/api";

/**
 * CAPTCHA visual propio (imagen SVG servida por el backend).
 *
 * - Solicita `GET /api/auth/captcha` al montarse.
 * - Informa al formulario mediante `onChange({ captchaToken, captchaText })`.
 * - `resetKey` permite pedir una imagen nueva cuando el envío falla.
 */
function CaptchaField({ onChange, resetKey = 0, error }) {
  const [challenge, setChallenge] = useState(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const onChangeRef = useRef(onChange);
  const requestRef = useRef(0);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setLoadError("");
    setText("");
    onChangeRef.current?.({ captchaToken: "", captchaText: "" });

    try {
      const data = await apiRequest("/auth/captcha");
      if (requestId !== requestRef.current) {
        return;
      }
      setChallenge(data);
    } catch (requestError) {
      if (requestId !== requestRef.current) {
        return;
      }
      setChallenge(null);
      setLoadError(requestError.message || "No se pudo cargar el CAPTCHA.");
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    // Se aplaza al siguiente tick para no encadenar renders desde el efecto.
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, resetKey]);

  const handleText = (event) => {
    const next = event.target.value
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 5)
      .toUpperCase();
    setText(next);
    onChangeRef.current?.({ captchaToken: challenge?.captchaToken ?? "", captchaText: next });
  };

  return (
    <div>
      <span className="text-sm font-medium text-slate-700">Verificación CAPTCHA</span>

      <div className="mt-1 flex flex-wrap items-start gap-3">
        <div className="flex h-20 w-[220px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          {loading ? (
            <Loader2 size={22} className="animate-spin text-slate-400" />
          ) : challenge ? (
            <img
              src={challenge.imageDataUrl}
              alt="Código CAPTCHA de 5 caracteres"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="px-3 text-center text-xs text-slate-400">Imagen no disponible</span>
          )}
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Recargar código
        </button>
      </div>

      <div className="relative mt-3">
        <ShieldCheck
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={handleText}
          disabled={loading || !challenge}
          aria-invalid={Boolean(error)}
          aria-label="Código del CAPTCHA"
          placeholder="Escribe el código de 5 caracteres"
          maxLength={5}
          className={`w-full rounded-lg border py-2.5 pl-10 pr-4 uppercase tracking-[0.35em] focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-slate-50 disabled:text-slate-400 ${
            error ? "border-red-400" : "border-slate-200 focus:border-brand-500"
          }`}
        />
      </div>

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {loadError && (
        <p className="mt-1 text-xs text-red-600">
          {loadError}{" "}
          <button type="button" onClick={load} className="font-semibold underline">
            Reintentar
          </button>
        </p>
      )}
    </div>
  );
}

export default CaptchaField;
