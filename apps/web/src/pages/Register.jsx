import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from "lucide-react";
import PasswordStrength from "../components/PasswordStrength";
import CaptchaField from "../components/CaptchaField";
import { useAuth } from "../context/useAuth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[\p{L}\p{M}\s'.-]+$/u;

const INITIAL_FORM = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
};

function Register() {
  const { register, status } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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
    const fullName = form.fullName.trim().replace(/\s+/g, " ");

    if (fullName.length < 2 || fullName.length > 120) {
      nextErrors.fullName = "El nombre completo debe tener entre 2 y 120 caracteres.";
    } else if (!NAME_PATTERN.test(fullName)) {
      nextErrors.fullName = "El nombre solo puede contener letras, espacios, puntos y guiones.";
    }

    if (!EMAIL_PATTERN.test(form.email.trim())) {
      nextErrors.email = "Introduce un correo electrónico válido.";
    }

    if (form.password.length < 8) {
      nextErrors.password = "La contraseña debe tener al menos 8 caracteres.";
    } else if (!/[a-z]/.test(form.password) || !/[A-Z]/.test(form.password) || !/\d/.test(form.password)) {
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
      await register({
        fullName: form.fullName.trim().replace(/\s+/g, " "),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        captchaToken: captcha.captchaToken,
        captchaText: captcha.captchaText,
      });
      navigate("/login", {
        replace: true,
        state: { registered: true, email: form.email.trim() },
      });
    } catch (error) {
      setServerError(error.message);
      if (error.status === 409) {
        setErrors((current) => ({ ...current, email: "Este correo ya está registrado." }));
      }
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
              <UserPlus size={14} /> Nueva cuenta
            </div>
            <h2 className="text-3xl font-extrabold leading-tight">
              Únete a{" "}
              <span className="bg-gradient-to-r from-brand-300 to-accent-400 bg-clip-text text-transparent">
                AutoMarket
              </span>
            </h2>
            <p className="text-slate-300 mt-4 text-sm leading-relaxed">
              Crea tu cuenta de cliente para guardar favoritos, recibir cotizaciones y dar
              seguimiento a tus compras.
            </p>
          </div>
          <ol className="space-y-4 text-sm text-slate-200 mt-10">
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 border border-white/20 text-xs font-bold">
                1
              </span>
              Completa tus datos personales.
            </li>
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 border border-white/20 text-xs font-bold">
                2
              </span>
              Elige una contraseña fuerte.
            </li>
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 border border-white/20 text-xs font-bold">
                3
              </span>
              Accede y empieza a explorar.
            </li>
          </ol>
        </aside>

        <section className="p-6 sm:p-10">
          <div className="lg:hidden inline-flex items-center gap-2 bg-brand-50 text-brand-700 rounded-full px-3 py-1 text-xs font-semibold mb-6">
            <UserPlus size={14} /> Nueva cuenta
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Crear cuenta</h1>
          <p className="text-slate-500 mt-2 text-sm">
            ¿Ya tienes una cuenta?{" "}
            <Link to="/login" className="text-brand-600 font-semibold hover:underline">
              Iniciar sesión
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
              <label htmlFor="register-name" className="text-sm font-medium text-slate-700">
                Nombre completo
              </label>
              <div className="relative mt-1">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="register-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={handleChange}
                  aria-invalid={Boolean(errors.fullName)}
                  placeholder="María Pérez"
                  className={`w-full pl-10 pr-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    errors.fullName ? "border-red-400" : "border-slate-200 focus:border-brand-500"
                  }`}
                />
              </div>
              {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName}</p>}
            </div>

            <div>
              <label htmlFor="register-email" className="text-sm font-medium text-slate-700">
                Correo electrónico
              </label>
              <div className="relative mt-1">
                <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="register-email"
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
              <label htmlFor="register-password" className="text-sm font-medium text-slate-700">
                Contraseña
              </label>
              <div className="relative mt-1">
                <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="register-password"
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
              {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
              <PasswordStrength password={form.password} />
            </div>

            <div>
              <label htmlFor="register-confirm" className="text-sm font-medium text-slate-700">
                Confirmar contraseña
              </label>
              <div className="relative mt-1">
                <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="register-confirm"
                  name="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  placeholder="Repite tu contraseña"
                  className={`w-full pl-10 pr-11 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    errors.confirmPassword ? "border-red-400" : "border-slate-200 focus:border-brand-500"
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
              {submitting ? <Loader2 size={18} className="animate-spin" /> : <UserPlus size={18} />}
              {submitting ? "Creando cuenta…" : "Crear cuenta"}
            </button>
          </form>

          <div className="mt-6 flex items-start gap-2 text-xs text-slate-400">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" />
            <span>
              Las cuentas nuevas se crean con rol <strong className="text-slate-500">Cliente</strong>.
              La asignación de otros roles es exclusiva del administrador.
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-400 flex items-center gap-1.5">
            <Sparkles size={13} /> Contraseña protegida con Argon2id.
          </p>
        </section>
      </div>
    </div>
  );
}

export default Register;
