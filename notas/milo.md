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

## Estructura para publicar (dos links separados)
- `milo/` → la web (Vercel proyecto 1). `milo-admin/` → el panel (Vercel proyecto 2, noindex). `milo-backend/` → datos en Google.
- Instalación completa (Google + Vercel + conexión) en `milo-backend/INSTRUCCIONES.md`.

## Panel de administración (`milo-admin/` + `milo-backend/`)
- `milo-backend/Code.gs` (API: GET ?api=catalogo para la web, POST {fn,args,pin} para el admin) y `Semilla.gs` (catálogo inicial, generado con `milo/herramientas/generar_semilla.js`).
- `milo-admin/index.html` + `config.js` (`window.MILO_API` = URL /exec; si está vacía la pide y la guarda en el navegador).
- Pensado para la mamá: guardado automático (sin botón Guardar), PIN recordado en el celular, letra grande y
  "Entrar con mi cara" (WebAuthn: Face ID / huella del celular; desbloquea el PIN guardado en ese celular).
- Links: web https://miloraciones.vercel.app · admin https://milo-admin-nine.vercel.app (Vercel, desde `main`).
- Panel con PIN (hash en Script Properties; 5 errores → bloqueo 10 min): precios, stock, visible/destacado,
  alta/edición de productos con foto (Drive), ajuste % por marca/categoría, promos con imagen/fechas/descuento, ajustes.
- La web lee `<URL /exec>?api=catalogo` vía `catalogo-remoto.js` (CONFIG.panelUrl en productos.js).
  Sin URL o sin respuesta: usa copia local (7 días) o el catálogo incluido.
- Stock vacío = sin control · 0 = "Sin stock" · ≤ 3 = "Últimas unidades". Promo con producto + % baja el precio.

## Pendientes
- [ ] Instalar los datos en Google y publicar `milo/` y `milo-admin/` en Vercel (ver `milo-backend/INSTRUCCIONES.md`).
- [ ] Poner la URL /exec en `milo/productos.js` (`panelUrl`) y en `milo-admin/config.js` (`MILO_API`).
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
