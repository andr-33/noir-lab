# Noir Lab

Estudio y galería fotográfica de eventos en blanco y negro con flujo QR para invitados.

## Desarrollo local

**Requisitos:** Node.js 22+ y npm.

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. (Opcional) Copiar `.env.example` a `.env` con las credenciales de Supabase.
   Si `.env` no tiene credenciales de Supabase, el servidor inicia en **modo local** con:
   - Admin inicial: `admin@noirlab.local` / `admin123`
   - Código de evento inicial: `2026`
3. Iniciar servidor de desarrollo (`http://localhost:6001`):
   ```bash
   npm run dev
   ```
4. Verificar tipos y compilar producción:
   ```bash
   npm run lint
   npm run build
   ```

## Configuración de producción ($0 Cost)

### 1. Supabase (DB + Auth + Storage)
1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. Ejecuta `supabase/schema.sql` en **SQL Editor**.
3. En **Authentication → Users → Add user**, crea la cuenta de **Admin** (marca *Auto Confirm User*).
4. Inserta su perfil en `public.profiles` con `role = 'admin'` (instrucción al final de `supabase/schema.sql`).

### 2. Vercel (Frontend + Serverless API)
1. Conecta el repositorio en [Vercel](https://vercel.com).
2. Configura las variables de entorno en Vercel:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET=noirlab-photos`
3. Despliega. `vercel.json` enruta `/api/*` al handler de Node/Sharp y el resto a la SPA.
