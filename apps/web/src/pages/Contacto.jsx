import { useState } from "react";
import { Send, CheckCircle2 } from "lucide-react";

function Contacto() {                                           /* P2 */
  const [form, setForm] = useState({ nombre: "", email: "",telefono: "", mensaje: "" });
  const [enviado, setEnviado] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log("Datos enviados:",form);                     /* P2 */
    setEnviado(true);
    setForm({ nombre: "", email: "",telefono: "", mensaje: "" });
    setTimeout(() => setEnviado(false), 3500);
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-16">
      <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900">Contáctanos</h1>
      <p className="text-slate-500 mt-2 mb-8">Nuestro equipo te responderá en menos de 24h.</p>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-8 space-y-4 shadow-sm">
        <div>
          <label className="text-sm font-medium text-slate-700">Nombre</label>
          <input
            name="nombre"
            value={form.nombre}
            onChange={handleChange}
            required
            className="w-full mt-1 px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700">Email</label>
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            required
            className="w-full mt-1 px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>
         {/* P2 */}

        <div>
          <label className="text-sm font-medium text-slate-700">Teléfono</label>
          <input
            name="telefono"
            type="tel"
            value={form.telefono}
            onChange={handleChange}
            placeholder="+591 "
            className="w-full mt-1 px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>


        <div>
          <label className="text-sm font-medium text-slate-700">Mensaje</label>
          <textarea
            name="mensaje"
            rows={5}
            value={form.mensaje}
            onChange={handleChange}
            required
            className="w-full mt-1 px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>
        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-brand-600 to-accent-500 hover:opacity-90 text-white py-3 rounded-xl font-semibold transition"
        >
          <Send size={18} /> Enviar mensaje
        </button>

        {enviado && (
          <div className="flex items-center gap-2 text-green-600 bg-green-50 border border-green-200 px-4 py-3 rounded-lg">
            <CheckCircle2 size={18} /> ¡Mensaje enviado correctamente!
          </div>
        )}
      </form>
    </div>
  );
}

export default Contacto;