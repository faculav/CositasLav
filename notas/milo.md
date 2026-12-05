# Milo Raciones — Web de ración y accesorios a domicilio

## Qué es
Tienda online de Milo Raciones: venta de ración para perros y gatos, snacks, antipulgas,
arena y accesorios, con entrega a domicilio en Ciudad de la Costa y alrededores.
No hay pago online: el cliente arma el pedido en la web y lo manda por WhatsApp.
Referencia de estructura: altoqueraciones.com (diseño y textos propios).

## Archivos
- `milo/index.html` — estructura: anuncio, header, hero con "¿Llegamos a tu barrio?", beneficios,
  categorías, tienda, cómo funciona, calculadora "¿Cuánto le dura la bolsa?", envíos, quiénes somos,
  preguntas frecuentes, marcas, footer, carrito lateral.
- `milo/styles.css` — estilos con la identidad de Milo: turquesa `#00B5B6`, naranja `#F29348`, blanco; Montserrat (títulos) + Nunito.
- `milo/images/logo-turquesa.svg` / `logo-blanco.svg` — logo vectorial (trazado del PNG de 2000 px): nítido en cualquier tamaño.
- `milo/images/flyer-*-800.jpg` / `-1400.jpg` — flyers en alta (2000 px de origen), cada uno en su sección:
  domicilio → portada · envíos gratuitos → sección Envíos · ración (calidad + pagos + contacto) → Quiénes somos.
- `milo/script.js` — catálogo, filtros, buscador, carrito (se guarda en el navegador),
  armado del mensaje de WhatsApp, zonas y calculadora.
- `milo/alimentos.js` — alimentos para perros y gatos (247 productos, 320 presentaciones) importados de
  distribuidoralopez.com.uy. **Generado**: no se edita a mano.
- `milo/herramientas/importar_lopez.py` — vuelve a bajar alimentos, precios y fotos de la distribuidora
  (`cd milo && python3 herramientas/importar_lopez.py`). Tiene `MARGEN` para sumar un % a los precios.
- `milo/images/alimentos/` — fotos de los alimentos (bajadas por el importador).
- `milo/productos.js` — contenido editable: `CONFIG` (WhatsApp, Instagram,
  email, hora de corte), `ZONAS` y `PRODUCTOS`.
- `milo/images/LEEME.txt` — nombres exactos de fotos y logos que espera la web.

## Decisiones
- Cada producto tiene varias presentaciones (kg o tamaño) con su precio; si tiene `kg` muestra el precio por kilo.
- El carrito arma un mensaje de WhatsApp con productos, total, envío, nombre, barrio, dirección y forma de pago.
- Envío siempre gratis, sin mínimo de compra.
- Carrasco y Ciudad de la Costa: lunes a sábado, en el día si se pide antes de las 14 h. Alrededores (Paso Carrasco, Colonia Nicolich): días fijos.
- No se reparte después del peaje (Neptunia, Pinamar, Salinas, etc.).
- Estética tipo app (fondo gris suave, tarjetas blancas redondeadas, categorías en círculos con íconos, "+" naranja en cada producto, barra de navegación inferior en el celular). Sin animaciones.
- Antes: botones blancos con letra del color de fondo (turquesa), o con borde y sin relleno sobre fondo blanco.
- Logo grande en blanco en la portada; en el header, logo turquesa con la bajada "Raciones & Accesorios".
- Si falta una foto, se muestra un recuadro liso con el nombre de la marca; si falta un logo de marca, se muestra el nombre.

## Plaquit (chapita QR)
- Sección propia (`#plaquit`) con video (`images/plaquit-video.mp4`, comprimido, sin audio, se reproduce al tocar) y foto de las chapitas.
- Producto `plaquit` en `productos.js` con `precio: null` → se muestra "Consultar" y en el pedido "precio a confirmar".

## Dónde estamos (mapa)
- Sección `#tienda-fisica`: Google Maps embebido + tarjeta negra con la tienda + pasos + barra de cobertura Carrasco → El Pinar.
- La dirección se carga en `CONFIG.tienda.direccion` (productos.js). Vacía = mapa de Ciudad de la Costa y "Dirección a confirmar".
- No se pudo leer el Instagram (bloquea el acceso automático): falta la dirección real.

## Publicación (dos links en Vercel, desde `main`)
- Web: https://miloraciones.vercel.app (proyecto `milo-raciones`, Root Directory `milo`).
- Admin: https://milo-admin-nine.vercel.app (proyecto `milo-admin`, Root Directory `milo-admin`, noindex).

## Panel de administración (`milo-admin/`, ver `milo-admin/LEEME.md`)
- Funciones de Vercel en `milo-admin/api/` + base Upstash Redis creada desde Vercel (Storage). Sin Google.
- La web lee `https://milo-admin-nine.vercel.app/api/catalogo` (CONFIG.panelUrl); si falla usa copia local o el catálogo incluido.
- Pensado para la mamá: PIN recordado + "Entrar con mi cara" (WebAuthn), guardado automático, letra grande,
  stock con − / + (baja con ventas, sube con compras), botón "Pedir lo que falta a la distribuidora" (WhatsApp).
- Secciones: Inicio (resumen, para avisar, recordatorios, stock bajo) · Productos · Ventas (movimientos: ventas y compras
  por mes) · Clientes (fichas con mascotas, consumo estimado, historial, pagos, recordatorios) · Más (promos y ajustes).
- PIN con sal en Redis, 5 errores → bloqueo 10 min. Fotos subidas guardadas en Redis y servidas por `/api/foto`.

## Pendientes
- [ ] Conectar Upstash Redis al proyecto milo-admin en Vercel (ver `milo-admin/LEEME.md`) y hacer Redeploy.
- [ ] Dirección de la tienda en `CONFIG.tienda.direccion`.
- [ ] Foto de un perro (ideal: Milo) con la chapita: `images/plaquit-perro.jpg` (cuadrada, ~900 px).
- [ ] Precio de Plaquit (en `productos.js`).
- [x] WhatsApp (`097 051 833`) y email (`infomiloraciones@gmail.com`) cargados.
- [x] Instagram: `milo.raciones`.
- [x] Alimentos cargados desde Distribuidora López (precios de la distribuidora, sin margen).
- [ ] Definir margen sobre los precios de la distribuidora (`MARGEN` en el importador).
- [ ] Revisar fotos: algunas muestran regalos/promos de la distribuidora (contenedores, galletitas).
- [ ] Confirmar permiso para usar las fotos de la distribuidora.
- [ ] Snacks, antipulgas, arena y accesorios siguen siendo de ejemplo.
- [ ] Confirmar días de reparto y hora de corte.
- [x] Logo vectorial y flyers en alta.
- [ ] 68 fotos de alimentos vienen chicas desde la distribuidora (< 400 px): conseguir mejores si se puede.
- [ ] Fotos de productos, logos de marcas y foto de Milo (`milo.jpg`).
- [ ] Publicar el sitio (hosting y dominio).
