const CHECKS = [
  { key: "length", label: "8 caracteres o más", test: (value) => value.length >= 8 },
  { key: "long", label: "12 caracteres recomendado", test: (value) => value.length >= 12 },
  { key: "case", label: "Mayúscula y minúscula", test: (value) => /[a-z]/.test(value) && /[A-Z]/.test(value) },
  { key: "number", label: "Al menos un número", test: (value) => /\d/.test(value) },
  { key: "symbol", label: "Un símbolo recomendado", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

const LEVELS = [
  { label: "Muy débil", color: "bg-red-500", text: "text-red-600" },
  { label: "Débil", color: "bg-orange-500", text: "text-orange-600" },
  { label: "Media", color: "bg-amber-500", text: "text-amber-600" },
  { label: "Fuerte", color: "bg-lime-500", text: "text-lime-600" },
  { label: "Muy fuerte", color: "bg-green-500", text: "text-green-600" },
];

function PasswordStrength({ password }) {
  const results = CHECKS.map((check) => ({ ...check, met: check.test(password) }));
  const passed = results.filter((check) => check.met).length;
  const score = Math.min(4, passed);
  const level = LEVELS[score];

  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="flex-1 grid grid-cols-4 gap-1">
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-colors ${
                password && index < score ? level.color : "bg-slate-200"
              }`}
            />
          ))}
        </div>
        <span className={`text-xs font-semibold w-20 text-right ${password ? level.text : "text-slate-400"}`}>
          {password ? level.label : "Sin evaluar"}
        </span>
      </div>
      <ul className="mt-2 grid sm:grid-cols-2 gap-x-4 gap-y-1">
        {results.map((check) => (
          <li
            key={check.key}
            className={`text-xs flex items-center gap-1.5 ${
              check.met ? "text-green-600" : "text-slate-400"
            }`}
          >
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                check.met ? "bg-green-500" : "bg-slate-300"
              }`}
            />
            {check.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PasswordStrength;
