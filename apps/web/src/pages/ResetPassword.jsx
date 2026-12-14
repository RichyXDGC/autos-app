import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import PasswordStrength from "../components/PasswordStrength";
import CaptchaField from "../components/CaptchaField";
import { apiRequest } from "../lib/api";

const INITIAL_FORM = {
  password: "",
  confirmPassword: "",
};

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [captcha, setCaptcha] = useState({ captchaToken: "", captchaText: "" });
  const [captchaKey, setCaptchaKey] = useState(0);

  const handleCaptcha = useCallback((value) => setCaptcha(value), []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setServerError("");
  };

  const validate = () => {
    const nextErrors = {};
    if (form.password.length < 8) {
      nextErrors.password = "La contraseña debe tener al menos 8 caracteres.";
    } else if (
      !/[a-z]/.test(form.password) ||
      !/[A-Z]/.test(form.password) ||
      !/\d/.test(form.password)
    ) {
      nextErrors.password = "Incluye al menos una minúscula, una mayúscula y un número.";
    }
    if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = "Las contraseñas no coinciden.";
    }
    if (!captcha.captchaText.trim()) {
      nextErrors.captcha = "Escribe el código del CAPTCHA.";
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

    setSubmitting(true);
    setServerError("");
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        body: {
          token,
          password: form.password,
          confirmPassword: form.confirmPassword,
          captchaToken: captcha.captchaToken,
          captchaText: captcha.captchaText,
        },
      });
      setSuccess(true);
      setForm(INITIAL_FORM);
    } catch (requestError) {
      setServerError(requestError.message);
      setCaptcha({ captchaToken: "", captchaText: "" });
      setCaptchaKey((current) => current + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const invalidLink = !token;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid lg:grid-cols-2">
        <aside className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-brand-700 text-white p-10">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-xs font-medium mb-8">
              <KeyRound size={14} /> Nueva contraseña
            </div>
            <h2 className="text-3xl font-extrabold leading-tight">
              Crea una contraseña{" "}
              <span className="bg-gradient-to-r from-brand-300 to-accent-400 bg-clip-text text-transparent">
                segura
              </span>
            </h2>
            <p className="text-slate-300 mt-4 text-sm leading-relaxed">
              Usa al menos 8 caracteres con mayúsculas, minúsculas y números. Al guardar, se
              cerrarán todas las sesiones abiertas de tu cuenta.
            </p>
          </div>
          <ul className="space-y-3 text-sm text-slate-200 mt-10">
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Hash Argon2id
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Enlace de un solo uso
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Revocación de sesiones
            </li>
          </ul>
        </aside>

        <section className="p-6 sm:p-10">
          <div className="lg:hidden inline-flex items-center gap-2 bg-brand-50 text-brand-700 rounded-full px-3 py-1 text-xs font-semibold mb-6">
            <KeyRound size={14} /> Nueva contraseña
          </div>

          {invalidLink ? (
            <div>
              <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-red-50 text-red-600 mb-5">
                <AlertCircle size={28} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Enlace no válido
              </h1>
              <p className="text-slate-600 mt-3 text-sm leading-relaxed">
                El enlace de recuperación está incompleto o ha caducado. Solicita uno nuevo para
                continuar.
              </p>
              <div className="mt-7 flex flex-col sm:flex-row gap-3">
                <Link
                  to="/recuperar-password"
                  className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 text-white px-5 py-3 rounded-xl font-semibold transition"
                >
                  <KeyRound size={18} /> Solicitar un enlace nuevo
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-5 py-3 rounded-xl font-semibold transition"
                >
                  <ArrowLeft size={18} /> Volver al inicio de sesión
                </Link>
              </div>
            </div>
          ) : success ? (
            <div>
              <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-green-50 text-green-600 mb-5">
                <CheckCircle2 size={28} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Contraseña actualizada
              </h1>
              <p className="text-slate-600 mt-3 text-sm leading-relaxed">
                Tu contraseña se restableció correctamente y cerramos todas las sesiones abiertas.
                Ya puedes iniciar sesión con tu nueva contraseña.
              </p>
              <div className="mt-7">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 text-white px-5 py-3 rounded-xl font-semibold transition"
                >
                  <ArrowLeft size={18} /> Iniciar sesión
                </Link>
              </div>
            </div>
          ) : (
            <>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Restablecer contraseña
              </h1>
              <p className="text-slate-500 mt-2 text-sm">
                Elige una contraseña nueva para tu cuenta.{" "}
                <Link to="/login" className="text-brand-600 font-semibold hover:underline">
                  Volver al inicio de sesión
                </Link>
              </p>

              {serverError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl"
                >
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                <div>
                  <label htmlFor="reset-password" className="text-sm font-medium text-slate-700">
                    Nueva contraseña
                  </label>
                  <div className="relative mt-1">
                    <Lock
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="reset-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={handleChange}
                      aria-invalid={Boolean(errors.password)}
                      placeholder="Mínimo 8 caracteres"
                      className={`w-full pl-10 pr-11 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                        errors.password ? "border-red-400" : "border-slate-200 focus:border-brand-500"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-red-600 mt-1">{errors.password}</p>
                  )}
                  <PasswordStrength password={form.password} />
                </div>

                <div>
                  <label htmlFor="reset-confirm" className="text-sm font-medium text-slate-700">
                    Confirmar contraseña
                  </label>
                  <div className="relative mt-1">
                    <Lock
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="reset-confirm"
                      name="confirmPassword"
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      value={form.confirmPassword}
                      onChange={handleChange}
                      aria-invalid={Boolean(errors.confirmPassword)}
                      placeholder="Repite tu contraseña"
                      className={`w-full pl-10 pr-11 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                        errors.confirmPassword
                          ? "border-red-400"
                          : "border-slate-200 focus:border-brand-500"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((current) => !current)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showConfirm ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-xs text-red-600 mt-1">{errors.confirmPassword}</p>
                  )}
                </div>

                <CaptchaField
                  resetKey={captchaKey}
                  onChange={handleCaptcha}
                  error={errors.captcha}
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-white py-3 rounded-xl font-semibold transition"
                >
                  {submitting ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={18} />
                  )}
                  {submitting ? "Guardando…" : "Guardar nueva contraseña"}
                </button>
              </form>

              <p className="mt-6 text-xs text-slate-400 flex items-center gap-1.5">
                <Sparkles size={13} /> Al guardar se revocan todas las sesiones activas de tu
                cuenta.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default ResetPassword;
