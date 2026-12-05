# Milo — Web, panel de administración y datos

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

## Cómo está armado

| Carpeta | Qué es | Dónde se publica |
|---|---|---|
| `milo/` | La web de la tienda | Vercel (proyecto 1) → ej. `milo-raciones.vercel.app` |
| `milo-admin/` | El panel de administración | Vercel (proyecto 2) → ej. `milo-admin.vercel.app` |
| `milo-backend/` | Los datos (Google Sheets + Apps Script) | La cuenta de Google de Milo |

Las dos páginas son independientes y cada una tiene su link. Las dos leen y escriben en la
misma planilla de Google.

## 1. Los datos en Google (una sola vez, ~5 minutos)

1. Entrá a [sheets.new](https://sheets.new) con la cuenta de Google de Milo. Nombre:
   `Milo — Datos de la web`.
2. En la planilla: **Extensiones → Apps Script**.
3. En `Código.gs`, borrá lo que tenga y pegá TODO [`Code.gs`](Code.gs).
4. Botón **+ → Secuencia de comandos**, nombre `Semilla`, y pegá TODO [`Semilla.gs`](Semilla.gs).
5. **Guardar** (Ctrl+S).
6. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario** (la web y el panel tienen que poder leerla;
     las modificaciones igual piden el PIN).
   - **Implementar** → *Autorizar acceso* → si aparece "Google no verificó esta app":
     *Configuración avanzada → Ir a … (no seguro)* → *Permitir*.
7. **Copiá la URL** que termina en `/exec`. Es "la dirección de los datos".

## 2. Las dos páginas en Vercel (una sola vez, ~5 minutos)

En [vercel.com](https://vercel.com) → **Add New → Project** → importá el repositorio de GitHub
`CositasLav` **dos veces**:

| | Proyecto 1: la web | Proyecto 2: el admin |
|---|---|---|
| Project Name | `milo-raciones` | `milo-admin` (o algo menos obvio) |
| Root Directory | `milo` | `milo-admin` |
| Framework Preset | Other | Other |
| Build Command | (vacío) | (vacío) |

Vercel da un link para cada uno. Cada vez que se actualiza el repositorio, se republican solos.

> Vercel publica la rama principal (`main`). Si el trabajo está en otra rama, hay que unirla a
> `main` o elegir esa rama en *Settings → Git → Production Branch*.

## 3. Conectar todo

1. **Web → datos:** en `milo/productos.js`, pegar la dirección de los datos en `panelUrl: ""`.
2. **Admin → datos:** en `milo-admin/config.js`, pegarla en `window.MILO_API = ""`.
   (Si queda vacía, el panel la pide la primera vez que entrás y la recuerda en ese navegador.)
3. **Entrá al admin y creá el PIN enseguida** (de 4 a 8 números). Hasta que exista, el primero
   que entre lo crea.
4. En el admin → **Ajustes**: completá la dirección de la tienda y la **dirección de la web**
   (el link de Vercel del proyecto 1, para ver las fotos de los productos en el panel).

 el panel).

## Uso en el celular

Abrí el link del admin y agregalo a la pantalla de inicio para que quede como una app:
- **iPhone (Safari):** compartir → *Agregar a pantalla de inicio*.
- **Android (Chrome):** menú ⋮ → *Agregar a pantalla principal*.

## Cosas a saber

- **Los cambios se ven en la web en 1 o 2 minutos** (la web guarda una copia corta para cargar
  rápido). Quien ya tenía la web abierta los ve al volver a entrar.
- **Los cambios se guardan solos** un segundo después de escribir (aparece "✓ Guardado").
- **Entrar con la cara:** después de poner el PIN la primera vez, el panel ofrece activarlo. Usa el
  Face ID o la huella del celular; la cara nunca sale del teléfono. Se activa o desactiva en Ajustes.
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

- **Páginas (`milo/`, `milo-admin/`):** se republican solas en Vercel al actualizar el repositorio.
- **Datos (`Code.gs`):** después de editarlo en Apps Script →
  **Implementar → Administrar implementaciones → (lápiz) → Versión: Nueva versión → Implementar**.
  La dirección de los datos no cambia.

> `Semilla.gs` solo se usa la primera vez (cuando la pestaña Productos todavía no existe).
> Para regenerarlo con el catálogo actual: `cd milo && node herramientas/generar_semilla.js`.
