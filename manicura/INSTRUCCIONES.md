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
5. **Publicar.** Subí la carpeta `manicura/` a **Netlify** (arrastrar y soltar en app.netlify.com/drop) o a GitHub Pages. Opcional: conectá un dominio, por ejemplo `abaru.uy`.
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

## Notas

- Las fotos de *Inspo* están en `img/trabajos/` y la lista está en `index.html` (`galeria`).
- Si no hay internet o falla Supabase, la web ofrece reservar por WhatsApp.
- El plan gratis de Supabase pausa el proyecto tras 1 semana **sin ninguna visita**. Con uso normal no pasa, y si pasa se reactiva desde el panel de Supabase.
