// GET /api/catalogo — lo lee la web pública (miloraciones.vercel.app). Sin datos privados.
const { catalogoPublico, responder } = require("./_lib");

module.exports = async (req, res) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
  if (req.method === "OPTIONS") return responder(res, 204, {}, cors);
  try {
    // 20 s en la red de Vercel: los cambios del panel se ven casi al instante
    responder(res, 200, await catalogoPublico(), Object.assign({ "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" }, cors));
  } catch (e) {
    responder(res, 503, { error: String((e && e.message) || e) }, Object.assign({ "Cache-Control": "no-store" }, cors));
  }
};
