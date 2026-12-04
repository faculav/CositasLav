# Milo — Panel de administración

Desde el panel se puede, desde la compu o el celular:

- **Cambiar precios** de cualquier presentación (uno por uno o un % a toda una marca o categoría).
- **Cargar stock.** Vacío = sin control (siempre disponible). `0` = "Sin stock" en la web.
  Con 3 o menos unidades, la web muestra "Últimas unidades".
- **Ocultar o mostrar** productos, y **destacarlos** (salen primero en la tienda).
- **Crear, editar y borrar productos**, con foto.
- **Subir promociones** con imagen, texto, fechas y descuento. Si la promo tiene producto y
  descuento, el precio baja solo en la web mientras dure.
- **Ajustes de la tienda:** dirección (sale en el mapa), horario, hora límite, WhatsApp y un
  aviso que aparece arriba de todo en la web.

Los datos viven en una planilla de Google Sheets de la cuenta de Milo: gratis, sin servidores.
La web lee esa planilla. Si algún día no responde, la web sigue funcionando con el catálogo que
tiene incluido.

## Instalación (una sola vez, ~10 minutos)

1. **Crear la planilla.** Entrá a [sheets.new](https://sheets.new) con la cuenta de Google de
   Milo. Nombre: `Milo — Datos de la web`.
2. **Abrir el editor de código.** En la planilla: **Extensiones → Apps Script**.
3. **Pegar el backend.** En el archivo `Código.gs`, borrá lo que tenga y pegá TODO
   [`Code.gs`](Code.gs).
4. **Pegar el catálogo inicial.** Botón **+ → Secuencia de comandos**, nombre `Semilla`.
   Borrá lo que tenga y pegá TODO [`Semilla.gs`](Semilla.gs).
5. **Pegar el panel.** Botón **+ → HTML**, nombre exactamente `Index`. Borrá lo que tenga y pegá
   TODO [`Index.html`](Index.html).
6. **Guardar** (Ctrl+S).
7. **Publicar.** **Implementar → Nueva implementación**:
   - Tipo (engranaje): **Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario** (hace falta para que la web pueda leer los
     precios; el panel igual pide PIN).
   - **Implementar** → *Autorizar acceso* → elegí la cuenta → si aparece "Google no verificó esta
     app": *Configuración avanzada → Ir a … (no seguro)* → *Permitir*. Es normal: la "app" es
     este código y solo toca esta planilla y una carpeta de fotos en tu Drive.
8. **Copiar la URL** que termina en `/exec`.
9. **Crear el PIN enseguida.** Abrí esa URL: la primera vez pide crear un PIN de 4 a 8 números.
   Hacelo apenas publiques (hasta que exista el PIN, el primero que entre lo crea).
10. **Conectar la web.** Pasale la URL `/exec` a quien mantiene la web (o pegala vos en
    `milo/productos.js`, en `panelUrl: ""`). Desde ese momento la web toma los datos del panel.
11. En el panel → **Ajustes**: completá la **dirección de la tienda** y la **dirección de la web**
    (para ver las fotos de los productos en el panel).

## Uso en el celular

Abrí la URL del panel y agregala a la pantalla de inicio para que quede como una app:
- **iPhone (Safari):** compartir → *Agregar a pantalla de inicio*.
- **Android (Chrome):** menú ⋮ → *Agregar a pantalla principal*.

## Cosas a saber

- **Los cambios se ven en la web en 1 o 2 minutos** (la web guarda una copia corta para cargar
  rápido). Quien ya tenía la web abierta los ve al volver a entrar.
- **Cambios en la lista:** al tocar precios o stock aparece abajo "N cambios sin guardar".
  No se guarda nada hasta tocar **Guardar**.
- **PIN:** después de 5 intentos fallidos, el acceso se bloquea 10 minutos. Se cambia en
  Ajustes. Si lo olvidás: en Apps Script → ⚙ Configuración del proyecto → Propiedades de la
  secuencia de comandos → borrá `PIN_HASH`, y la próxima vez que entres pide crear uno nuevo.
- **Fotos:** se guardan en la carpeta `Milo — Fotos de la web` de tu Drive (compartidas con
  "cualquiera con el enlace", así se ven en la web). Se achican solas antes de subir.
- **La planilla es la base de datos.** Se puede mirar y hasta editar a mano con cuidado
  (por ejemplo, para cambiar muchas cosas de una). **Archivo → Historial de versiones** permite
  volver atrás ante cualquier error.
- **Promos:** "Programada" = todavía no empezó, "Vencida" = ya terminó, "Pausada" = la
  apagaste. Solo las "Activas" aparecen en la web.

## Si más adelante cambian el código

Después de editar `Code.gs` o `Index.html` en Apps Script:
**Implementar → Administrar implementaciones → (lápiz) → Versión: Nueva versión → Implementar**.
La URL no cambia.

> `Semilla.gs` solo se usa la primera vez (cuando la pestaña Productos todavía no existe).
> Para regenerarlo con el catálogo actual de la web: `cd milo && node herramientas/generar_semilla.js`.
