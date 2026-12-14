import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import CaptchaField from "../components/CaptchaField";
import { useAuth } from "../context/useAuth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Login() {
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const redirectTo =
    typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/cuenta";

  const [form, setForm] = useState({
    email: location.state?.email ?? "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [captcha, setCaptcha] = useState({ captchaToken: "", captchaText: "" });
  const [captchaKey, setCaptchaKey] = useState(0);

  useEffect(() => {
    if (status === "authenticated") {
      navigate("/cuenta", { replace: true });
    }
  }, [status, navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setServerError("");
  };

  const handleCaptcha = useCallback((value) => setCaptcha(value), []);

  const validate = () => {
    const nextErrors = {};
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      nextErrors.email = "Introduce un correo electrónico válido.";
    }
    if (!form.password) {
      nextErrors.password = "Introduce tu contraseña.";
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
      await login({
        email: form.email.trim(),
        password: form.password,
        captchaToken: captcha.captchaToken,
        captchaText: captcha.captchaText,
      });
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(error.message);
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
              <ShieldCheck size={14} /> Acceso seguro
            </div>
            <h2 className="text-3xl font-extrabold leading-tight">
              Bienvenido de nuevo a{" "}
              <span className="bg-gradient-to-r from-brand-300 to-accent-400 bg-clip-text text-transparent">
                AutoMarket
              </span>
            </h2>
            <p className="text-slate-300 mt-4 text-sm leading-relaxed">
              Inicia sesión para gestionar tus favoritos, cotizaciones y operaciones. Protegemos
              tu cuenta con sesiones HttpOnly, tokens rotativos y bloqueo ante intentos fallidos.
            </p>
          </div>
          <ul className="space-y-3 text-sm text-slate-200 mt-10">
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Contraseñas cifradas con Argon2id
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Bloqueo temporal tras 3 intentos
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-brand-300" /> Cookies HttpOnly y SameSite
            </li>
          </ul>
        </aside>

        <section className="p-6 sm:p-10">
          <div className="lg:hidden inline-flex items-center gap-2 bg-brand-50 text-brand-700 rounded-full px-3 py-1 text-xs font-semibold mb-6">
            <ShieldCheck size={14} /> Acceso seguro
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Iniciar sesión</h1>
          <p className="text-slate-500 mt-2 text-sm">
            ¿Aún no tienes cuenta?{" "}
            <Link to="/registro" className="text-brand-600 font-semibold hover:underline">
              Crear una cuenta
            </Link>
          </p>

          {location.state?.registered && (
            <div className="mt-5 flex items-start gap-2 text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-3 rounded-xl">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              <span>Cuenta creada correctamente. Ya puedes iniciar sesión.</span>
            </div>
          )}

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
              <label htmlFor="login-email" className="text-sm font-medium text-slate-700">
                Correo electrónico
              </label>
              <div className="relative mt-1">
                <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  aria-invalid={Boolean(errors.email)}
                  placeholder="tu@correo.com"
                  className={`w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    errors.email ? "border-red-400" : "border-slate-200 focus:border-brand-500"
                  }`}
                />
              </div>
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="login-password" className="text-sm font-medium text-slate-700">
                  Contraseña
                </label>
                <Link
                  to="/recuperar-password"
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
              <div className="relative mt-1">
                <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleChange}
                  aria-invalid={Boolean(errors.password)}
                  placeholder="Tu contraseña"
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
              {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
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
              {submitting ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />}
              {submitting ? "Verificando…" : "Entrar"}
            </button>
          </form>

          <p className="mt-6 text-xs text-slate-400 flex items-center gap-1.5">
            <Sparkles size={13} /> Tus credenciales viajan cifradas y nunca se guardan en el navegador.
          </p>
        </section>
      </div>
    </div>
  );
}

export default Login;
