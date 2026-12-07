// ABARU · Aviso automático por WhatsApp cuando se agenda un turno.
//
// Lo llama un "Database Webhook" de Supabase en cada INSERT de la tabla
// public.reservas (turnos de la web y los que ella carga a mano).
// Envía a la clienta la plantilla aprobada de WhatsApp Business
// ("turno_agendado") con: nombre, día, hora y servicio.
//
// Secretos que hay que cargar (Supabase → Edge Functions → Secrets):
//   WA_TOKEN       token permanente de la app de Meta (WhatsApp Cloud API)
//   WA_PHONE_ID    "Phone number ID" del número de ABARU en Meta
//   WA_PLANTILLA   (opcional) nombre de la plantilla, por defecto turno_agendado
//   WA_IDIOMA      (opcional) idioma de la plantilla, por defecto es
//   AVISO_SECRETO  una clave cualquiera; el webhook la manda en el header x-abaru-secreto

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// "093 407 510" → "59893407510" · "+598 93..." → "59893..." · "93407510" → "59893407510"
export function telUruguay(t: string): string | null {
  let d = (t || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("598")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  if (/^9\d{7}$/.test(d)) return "598" + d;          // celular uruguayo
  if (d.length >= 10 && d.length <= 15) return d;    // número extranjero con código de país
  return null;
}

// Las horas se guardan en hora local de Uruguay, sin zona: "2026-12-10T15:30:00"
export function fechaTexto(inicio: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(inicio);
  if (!m) throw new Error("fecha inválida: " + inicio);
  const [, a, me, d, h, mi] = m;
  const f = new Date(Date.UTC(+a, +me - 1, +d));
  return { dia: `${DIAS[f.getUTCDay()]} ${+d} de ${MESES[+me - 1]}`, hora: `${h}:${mi}` };
}

Deno.serve(async (req) => {
  const secreto = Deno.env.get("AVISO_SECRETO");
  if (!secreto || req.headers.get("x-abaru-secreto") !== secreto) {
    return new Response("no autorizado", { status: 401 });
  }
  const cuerpo = await req.json().catch(() => null);
  const r = cuerpo?.record;
  if (cuerpo?.type !== "INSERT" || cuerpo?.table !== "reservas" || !r) {
    return Response.json({ ok: true, omitido: "no es un turno nuevo" });
  }
  if (r.estado === "cancelada") return Response.json({ ok: true, omitido: "cancelado" });
  const tel = telUruguay(r.telefono);
  if (!tel) return Response.json({ ok: true, omitido: "sin teléfono válido" });

  const { dia, hora } = fechaTexto(r.inicio);
  const nombre = String(r.nombre || "").trim().split(/\s+/)[0] || "hola";
  const res = await fetch(`https://graph.facebook.com/v21.0/${Deno.env.get("WA_PHONE_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("WA_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: tel,
      type: "template",
      template: {
        name: Deno.env.get("WA_PLANTILLA") || "turno_agendado",
        language: { code: Deno.env.get("WA_IDIOMA") || "es" },
        components: [{
          type: "body",
          parameters: [nombre, dia, hora, String(r.servicios || "tu servicio")]
            .map((text) => ({ type: "text", text })),
        }],
      },
    }),
  });
  const detalle = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("WhatsApp rechazó el mensaje", res.status, JSON.stringify(detalle));
    return Response.json({ ok: false, error: detalle }, { status: 502 });
  }
  return Response.json({ ok: true, id: detalle?.messages?.[0]?.id });
});
