// POST /api/admin  — lo usa el panel (mismo sitio). Cuerpo: {"fn": "...", "args": [...], "pin": "..."}
const { apiCall, responder, leerCuerpo } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return responder(res, 405, { error: "Usá POST." });
  try {
    const pedido = JSON.parse((await leerCuerpo(req)) || "{}");
    const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0];
    const origen = proto + "://" + (req.headers["x-forwarded-host"] || req.headers.host);
    const resultado = await apiCall(pedido.fn, pedido.args || [], pedido.pin, { origen });
    responder(res, 200, { ok: resultado === undefined ? null : resultado }, { "Cache-Control": "no-store" });
  } catch (e) {
    responder(res, 200, { error: String((e && e.message) || e), sinBase: !!(e && e.sinBase) }, { "Cache-Control": "no-store" });
  }
};
