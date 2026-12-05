// GET /api/foto?id=… — fotos subidas desde el panel (productos y promos).
const { leerFoto, responder } = require("./_lib");

module.exports = async (req, res) => {
  try {
    const id = new URL(req.url, "http://x").searchParams.get("id");
    const foto = await leerFoto(id);
    if (!foto) return responder(res, 404, { error: "No existe" });
    res.statusCode = 200;
    res.setHeader("Content-Type", foto.tipo || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");  // cada foto tiene id único
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.end(Buffer.from(foto.datos, "base64"));
  } catch (e) {
    responder(res, 500, { error: String((e && e.message) || e) });
  }
};
