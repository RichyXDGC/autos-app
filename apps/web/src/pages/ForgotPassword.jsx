import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  MailCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import CaptchaField from "../components/CaptchaField";
import { apiRequest } from "../lib/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [captcha, setCaptcha] = useState({ captchaToken: "", captchaText: "" });
  const [captchaError, setCaptchaError] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  const handleCaptcha = useCallback((value) => {
    setCaptcha(value);
    setCaptchaError("");
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError("");

    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Introduce un correo electrónico válido.");
      return;
    }
    setError("");

    if (!captcha.captchaText.trim()) {
      setCaptchaError("Escribe el código del CAPTCHA.");
      return;
    }
    setCaptchaError("");
    setSubmitting(true);

    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: {
          email: email.trim(),
          captchaToken: captcha.captchaToken,
          captchaText: captcha.captchaText,
        },
      });
      setSent(true);
    } catch (requestError) {
      setServerError(requestError.message);
      setCaptcha({ captchaToken: "", captchaText: "" });
      setCaptchaKey((current) => current + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid lg:grid-cols-2">
        <aside className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-brand-700 text-white p-10">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-xs font-medium mb-8">
              <KeyRound size={14} /> Recuperación segura
            </div>
            <h2 className="text-3xl font-extrabold leading-tight">
              Recupera el acceso a{" "}
              <span className="bg-gradient-to-r from-brand-300 to-accent-400 bg-clip-text text-transparent">
                AutoMarket
              </span>
            </h2>
            <p className="text-slate-300 mt-4 text-sm leading-relaxed">
              Enviaremos un enlace de un solo uso a tu correo. Por seguridad, la respuesta es la
              misma exista o no una cuenta con ese correo.
            </p>
          </div>
          <ul className="space-y-3 text-sm text-slate-200 mt-10">
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Enlaces con caducidad
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Un solo uso por enlace
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Sesiones revocadas al cambiar
            </li>
          </ul>
        </aside>

        <section className="p-6 sm:p-10">
          <div className="lg:hidden inline-flex items-center gap-2 bg-brand-50 text-brand-700 rounded-full px-3 py-1 text-xs font-semibold mb-6">
            <KeyRound size={14} /> Recuperación segura
          </div>

          {sent ? (
            <div>
              <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-green-50 text-green-600 mb-5">
                <MailCheck size={28} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Revisa tu correo
              </h1>
              <p className="text-slate-600 mt-3 text-sm leading-relaxed">
                Si <strong className="text-slate-800">{email.trim()}</strong> está registrado,
                recibirás un enlace para restablecer tu contraseña. Puede tardar unos minutos en
                llegar.
              </p>
              <div className="mt-5 flex items-start gap-2 text-sm text-slate-600 bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-600" />
                <span>
                  El enlace caduca y solo puede usarse una vez. Si no ves el correo, revisa tu
                  carpeta de spam.
                </span>
              </div>
              <div className="mt-7 flex flex-col sm:flex-row gap-3">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 text-white px-5 py-3 rounded-xl font-semibold transition"
                >
                  <ArrowLeft size={18} /> Volver al inicio de sesión
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSent(false);
                    setCaptcha({ captchaToken: "", captchaText: "" });
                    setCaptchaError("");
                    setCaptchaKey((current) => current + 1);
                  }}
                  className="inline-flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-5 py-3 rounded-xl font-semibold transition"
                >
                  Usar otro correo
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                ¿Olvidaste tu contraseña?
              </h1>
              <p className="text-slate-500 mt-2 text-sm">
                Introduce tu correo y te enviaremos un enlace para crear una nueva.{" "}
                <Link to="/login" className="text-brand-600 font-semibold hover:underline">
                  Volver a iniciar sesión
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
                  <label htmlFor="forgot-email" className="text-sm font-medium text-slate-700">
                    Correo electrónico
                  </label>
                  <div className="relative mt-1">
                    <Mail
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="forgot-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setError("");
                        setServerError("");
                      }}
                      aria-invalid={Boolean(error)}
                      placeholder="tu@correo.com"
                      className={`w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                        error ? "border-red-400" : "border-slate-200 focus:border-brand-500"
                      }`}
                    />
                  </div>
                  {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
                </div>

                <CaptchaField
                  resetKey={captchaKey}
                  onChange={handleCaptcha}
                  error={captchaError}
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed text-white py-3 rounded-xl font-semibold transition"
                >
                  {submitting ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <MailCheck size={18} />
                  )}
                  {submitting ? "Enviando…" : "Enviar enlace de recuperación"}
                </button>
              </form>

              <p className="mt-6 text-xs text-slate-400 flex items-center gap-1.5">
                <Sparkles size={13} /> Por seguridad, no confirmamos si el correo existe en el
                sistema.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default ForgotPassword;
