# Milo — Panel de administración

Link: https://milo-admin-nine.vercel.app (proyecto `milo-admin` en Vercel, carpeta `milo-admin/`).

- **Página del panel:** `index.html` + `config.js` (`MILO_API = "/api/admin"`).
- **Servidor:** funciones de Vercel en `api/`:
  - `api/admin.js` → POST `{fn, args, pin}` (lo usa el panel).
  - `api/catalogo.js` → GET, lo lee la web pública (miloraciones.vercel.app).
  - `api/foto.js` → GET `?id=`, fotos subidas desde el panel.
  - `api/_lib.js` (lógica) y `api/_semilla.json` (catálogo inicial; regenerar con
    `cd milo && node herramientas/generar_semilla.js`).
- **Base de datos:** Upstash Redis conectado desde Vercel. Se usa por la API REST con
  `KV_REST_API_URL`/`KV_REST_API_TOKEN` (o `UPSTASH_REDIS_REST_URL`/`_TOKEN`).

## Conectar la base de datos (una sola vez, ~2 minutos, solo clics)

1. En Vercel, entrá al proyecto **milo-admin**.
2. Pestaña **Storage** → **Create Database** (o *Connect Database*).
3. Elegí **Upstash** → **Upstash for Redis** → **Continue**.
4. Plan **Free**, región la más cercana (por ejemplo *São Paulo* / `gru1`) → **Create**.
   Si te pide aceptar términos de Upstash, aceptá.
5. Cuando pregunte a qué proyecto conectarla: **milo-admin**, todos los entornos → **Connect**.
6. Pestaña **Deployments** → en el primero, **⋯ → Redeploy**.

Listo: la primera vez que se abre el panel se carga solo el catálogo actual, se crea el PIN y
la web (miloraciones.vercel.app) empieza a tomar precios, "hay / no hay", promos y ajustes.

## Cómo lo usa la dueña

- Abre el link, pone el PIN (o entra con la cara si lo activó) y está todo ahí.
- **Precio:** lo cambia y se guarda solo.
- **Hay / No hay:** un toque. "No hay" = en la web aparece "Sin stock".
- **Pedir lo que falta a la distribuidora:** arma un WhatsApp con todo lo marcado "No hay"
  (el número de la distribuidora se carga en Ajustes).
- **Promos, productos nuevos con foto, ajustes de la tienda**, todo desde el mismo panel.
- PIN: 5 errores → bloqueo de 10 minutos. Si se olvida, en Upstash (Storage → la base →
  *Data Browser*) se borra la clave `milo:pin` y la próxima vez pide crear uno nuevo.
