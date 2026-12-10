# ABARU · Web de reservas + panel

- **`/`**: la web para las clientas. Eligen servicio, día y hora, y reservan. Solo ven los horarios **libres**.
- **`/admin`**: el panel de ella. Tiene:
  - las tarjetas de regalo (crear, enviar la imagen y descontar saldo);
  - la agenda del día, con turnos, bloqueos y huecos libres;
  - los turnos nuevos para confirmar por WhatsApp;
  - los bloqueos de horas o días;
  - la edición de servicios y precios;
  - el horario semanal y los datos de contacto.

Todo vive en la misma web. Los datos se guardan en **Supabase** (base de datos gratis). La base misma impide que dos turnos se pisen, aunque dos clientas reserven a la vez. También impide reservar sobre un bloqueo o fuera del horario. Las clientas nunca ven nombres ni teléfonos de otras.

Mientras `config.js` esté vacío, todo funciona en **modo demo**: los datos quedan solo en ese navegador. Sirve para mostrarlo, pero no para usarlo de verdad.

## Puesta en marcha (una sola vez, ~15 min)

1. **Crear la base**
   1. Entrá a <https://supabase.com>, creá una cuenta y un proyecto nuevo. En región elegí *South America (São Paulo)*.
   2. Abrí **SQL Editor → New query**, pegá todo `supabase/schema.sql` y tocá **Run**.
2. **Cerrar el registro público.** En **Authentication → Sign In / Providers → Email**, desactivá *Allow new users to sign up*. Así nadie más puede crearse una cuenta.
3. **Crear el usuario de ella**
   1. En **Authentication → Users → Add user → Create new user**, poné su email y una contraseña, y marcá *Auto confirm*.
   2. En **SQL Editor**, corré esto (cambiando el email):
      ```sql
      insert into public.admins (user_id)
      select id from auth.users where email = 'SU_EMAIL@ejemplo.com';
      ```
4. **Conectar la web.** En **Project Settings → API**, copiá *Project URL* y la *anon public key* en `config.js`. Esa clave es pública a propósito: lo que protege los datos son las reglas de la base.
5. **Publicar.**
   1. Armá la versión para publicar con `npm install` y `npm run build` dentro de `manicura/`. Eso crea la carpeta `dist/`, con el código adaptado para que funcione también en celulares viejos (iPhone con iOS 12 o Android con Chrome 64 en adelante). Subí **`dist/`** a **Netlify**: se puede arrastrar y soltar en app.netlify.com/drop. No subas `manicura/` directo: en celulares viejos no cargarían los servicios.
   2. En **Site configuration → Change site name**, poné `abarunails`. La web queda en `https://abarunails.netlify.app`, el panel en `/admin` y el manual en `/manual`.
   3. **Dominio propio (opcional).** `abarunails.com` estaba libre al 9/12/2026, a unos US$ 12 por año. Se compra en Netlify, en **Domain management → Add a domain**, y se conecta solo, con HTTPS incluido. El dominio `.nails` no existe.
6. **Completar en el panel.** Entrá a `tusitio/admin` y, en **Ajustes**, cargá el **WhatsApp** y el **Instagram**. En **Servicios**, revisá las duraciones y las señas.

## Uso diario (ella)

- **Le reservan desde la web**:
  - El turno aparece en **Turnos → Nuevos** y el horario ya queda apartado.
  - Con **“Confirmar y avisar por WhatsApp”** se abre el chat con la clienta y un mensaje listo.
- **No puede o no quiere atender**:
  - Para una franja: en **Agenda**, tocá **Bloquear** en un hueco libre.
  - Para varios días: **Bloqueos → Bloquear varios días**.
  - Si en ese rango ya hay clientas, el panel avisa a quiénes contactar.
- **Le reservan por teléfono o en persona**: con **+ Turno** lo carga ella misma, y esa hora deja de ofrecerse en la web.
- **Cancelar** un turno libera el horario al instante.
- **Tarjetas de regalo**:
  1. Cuando alguien compra una, ella la crea en **Tarjetas → + Nueva** con el monto, para quién, de quién y el mensaje. Se genera un código único (ej. `ABARU-7K2M-9XQP`).
  2. **Enviar imagen** abre "Compartir" del celular con la imagen y el texto, listos para WhatsApp. En la compu la descarga.
  3. Quien la recibe ve su saldo con el link o en la web ("¿Te regalaron una tarjeta?") y puede poner el código al reservar.
  4. Cuando la usan: en el turno aparece **"🎁 Descontar de su tarjeta"**. Cada movimiento queda registrado y el saldo nunca queda negativo.

## WhatsApp automático a la clienta (opcional)

Cuando se agenda un turno, desde la web o con "+ Turno" en el panel, a la clienta le llega solo un WhatsApp del número de ABARU:

> Hola Sofía 💅 Tu turno en ABARU quedó agendado para el **jueves 10 de diciembre** a las **15:30** hs (Soft gel). Te esperamos en Lomas de Solymar. Si no podés venir, avisanos por acá 💗

WhatsApp solo permite mensajes automáticos con su **API oficial (Meta)**: no alcanza con la app común. Se configura una sola vez:

1. **Meta**: en business.facebook.com creá la cuenta comercial. En developers.facebook.com creá una app tipo *Business* y agregale **WhatsApp**. Después registrá el número de ABARU: con la opción *coexistencia* puede seguir usando la app WhatsApp Business en el celular. Si no, usá un número aparte.
2. **Plantilla**: en *WhatsApp Manager → Plantillas*, creá una nueva:
   - Nombre: `turno_agendado`.
   - Categoría: **Utilidad**.
   - Idioma: Español (`es`).
   - Texto: `Hola {{1}} 💅 Tu turno en ABARU quedó agendado para el {{2}} a las {{3}} hs ({{4}}). Te esperamos en Lomas de Solymar. Si no podés venir, avisanos por acá 💗`

   Meta la aprueba en minutos u horas.
3. **Token**: en *Configuración del negocio → Usuarios del sistema*, creá un usuario con permiso `whatsapp_business_messaging` y generá un token **permanente**. Anotá también el *Phone number ID* (aparece en la app, en WhatsApp → Configuración de la API).
4. **Supabase → Edge Functions**: subí la función `supabase/functions/aviso-turno`, ya sea con `supabase functions deploy aviso-turno --no-verify-jwt` o pegando el código en el editor web. En *Secrets*, cargá:
   - `WA_TOKEN`: el token del paso 3.
   - `WA_PHONE_ID`: el Phone number ID.
   - `AVISO_SECRETO`: cualquier clave larga que inventes.
5. **Supabase → Database → Webhooks → Create**:
   - Tabla `reservas`, evento **Insert**.
   - Tipo *Supabase Edge Function*: `aviso-turno`.
   - Header `x-abaru-secreto` con la misma clave que pusiste en `AVISO_SECRETO`.

**Costo**: los mensajes de utilidad son pagos y se cobran por mensaje, con tarifa por país (Uruguay ronda unos centavos de dólar). Se paga con tarjeta en Meta. Los teléfonos se aceptan como los escriben (`093 407 510`, `+598…`). Si un número no es válido, el turno se guarda igual y simplemente no sale el mensaje.

## Notas

- Las fotos de *Inspo* están en `img/trabajos/` y la lista está en `index.html` (`galeria`).
- Si no hay internet o falla Supabase, la web ofrece reservar por WhatsApp.
- El plan gratis de Supabase pausa el proyecto tras 1 semana **sin ninguna visita**. Con uso normal no pasa, y si pasa se reactiva desde el panel de Supabase.
