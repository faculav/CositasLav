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

Barra de abajo: **Inicio · Productos · Ventas · Clientes · Más**.

- **Inicio:** vendido hoy y en el mes, botones grandes "+ Nueva venta / + Compra / + Cliente",
  clientes **para avisar** (se les está terminando la comida, con botón de WhatsApp),
  recordatorios del día y **stock bajo** (con "Pedir lo que falta a la distribuidora").
- **Productos:** precio (se guarda solo) y **stock con − / +** (tocando el número se escribe;
  "—" = no se cuenta). El stock **baja solo con cada venta y sube con cada compra**.
- **Ventas (movimientos):** registrar ventas (cliente, productos, cómo pagó) y compras a la
  distribuidora; lista por mes con totales; tocando uno se ve el detalle y se puede borrar
  (el stock y la ficha del cliente vuelven a como estaban).
- **Clientes:** ficha con celular, barrio, mascotas (especie, peso, qué come), consumo estimado
  (g/día, cuánto le dura la bolsa, próxima compra), historial de compras, cuánto gastó, con qué
  suele pagar, recordatorios y botones de WhatsApp / llamar / nueva venta.
  El estado **Al día / Le toca en N días / Atrasado** sale de cada cuánto compra (o, si compró una
  sola vez, de los kilos comprados y lo que comen sus mascotas).
- **Mensajes por WhatsApp armados** (botón "Mensaje" en la ficha): le toca la comida, promo en lo que
  consume, pedido en camino, gracias por la compra, pago pendiente (si compró fiado) o mensaje libre;
  el texto se puede retocar antes de enviar.
- **Gracias con foto:** al guardar una venta con cliente se ofrece mandarle una imagen de agradecimiento
  (logo de Milo + su nombre + su mascota) con el menú de compartir del celular (WhatsApp → el contacto).
  También desde el detalle de cada venta. "Solo el texto" abre directo su chat.
- **Promos dirigidas:** cada promo con producto tiene "Avisar a clientes (N)": los clientes cuyas mascotas
  comen ese producto o que ya lo compraron, con su WhatsApp armado y marca ✓ de enviado.
  En Clientes hay un filtro "Con promo".
- **Costos y ganancia:** cada tamaño tiene "Te cuesta $" (se actualiza solo al cargar una compra con costo).
  Cada venta guarda el costo del momento; Inicio y Ventas muestran la ganancia del mes. El costo no sale en la web.
- **Clientes que no compran:** en Ajustes se elige cada cuántos días avisar (30 por defecto). Inicio muestra un aviso
  y la lista "Hace mucho que no compran" con un WhatsApp armado; al enviarlo queda marcado por 7 días.
- **Resumen de clientes** (Clientes → Resumen): cuánto gastó cada uno, cada cuántos días compra, cuánto por mes y por compra.
- **Más:** promociones y ajustes (dirección, horarios, WhatsApp, distribuidora, PIN, entrar con la cara).
- PIN: 5 errores → bloqueo de 10 minutos. Si se olvida, en Upstash (Storage → la base →
  *Data Browser*) se borra la clave `milo:pin` y la próxima vez pide crear uno nuevo.

## Datos guardados (Upstash Redis)

- `milo:datos` → catálogo, promos y ajustes · `milo:clientes` → clientes con su historial
- `milo:movs:AAAA-MM` → ventas y compras de cada mes · `milo:foto:<id>` → fotos subidas
- `milo:pin`, `milo:fallos`, `milo:bloqueo`, `milo:candado` → acceso y control de escrituras
