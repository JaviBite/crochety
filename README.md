# 🧶 Crochety — Zgz Stitches

Plataforma para gestionar nuestro pequeño negocio de crochet/amigurumis: pedidos,
gastos, balances, inventario de materiales y patrones estandarizados por IA.
Portfolio público estilo Pinterest en `/`, panel de gestión protegido en `/dashboard`.

## Stack

- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS v4 + shadcn/ui** — modo claro/oscuro + 4 acentos (menta, lavanda, melocotón, cielo)
- **next-intl** — UI bilingüe: español (por defecto, sin prefijo) e inglés (`/en`)
- **Postgres (Neon) + Prisma 7** (adapter pg), con variante doméstica SQLite
- **Vercel Blob, S3 o disco** — fotos y ficheros de patrones vía `/api/files`. Las miniaturas públicas usan el optimizador de Next.js.
- **Auth.js v5** — login con credenciales, sesión JWT, registro deshabilitado
- **Vercel AI SDK** — proveedor LLM configurable: Anthropic, OpenAI, OpenRouter u Ollama

## Desarrollo

```bash
cp .env.example .env        # rellena AUTH_SECRET, DATABASE_URL* y los USER1_/USER2_
npm install                 # postinstall ejecuta prisma generate
npx prisma migrate dev      # aplica migraciones a la BD de desarrollo
npm run db:seed             # crea los 2 usuarios del .env
npm run dev                 # http://localhost:3000
```

La BD de desarrollo puede ser un Postgres local (`docker run postgres`) o un
branch "dev" de Neon. Sin credenciales de almacenamiento externo, las subidas
se guardan en `./uploads`. Detalles en [deploy/README.md](deploy/README.md).

- `/` galería pública (español) · `/en` en inglés
- `/login` acceso al panel · `/dashboard` protegido por sesión

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:seed` | crea/actualiza los 2 usuarios desde `.env` |
| `npm run db:studio` | inspector visual de la BD |
| `npm run test` | tests unitarios (Vitest) |
| `npm run typecheck` | `tsc --noEmit` |

## Pedidos y patrones

Un pedido permite combinar varios patrones con una persona por línea. El precio
y el cobro son únicos por pedido. Si se deja el cobrador por defecto se usa la
persona de la primera línea. El filtro por responsable incluye todas las líneas.

La IA estima el tiempo a partir del nombre, cantidad, títulos de patrones y
coste conjunto de materiales. El cálculo usa 4 €/h y redondea a 0,50 €. La
referencia por pieza incluye materiales y ronda los 5 € para un llavero sencillo
y los 10–20 € para un peluche. Los trabajos complejos pueden superar ese rango.
Si el coste registrado supera la referencia, se cubre como mínimo ese coste.
El precio se cambia al pulsar «Aplicar». La calculadora manual sigue disponible.

En los patrones subidos como imágenes, «Ver imágenes» abre el original página
a página, tanto desde el listado como desde el detalle.

## Lanas e inventario

Al dar de alta un material, su ubicación inicial es el nombre de quien lo sube.
Puedes cambiarla o dejarla vacía. En Ajustes puedes configurar el umbral de
stock bajo. Por ejemplo, 0,25 avisa al quedar un cuarto de ovillo. Con 0 se
desactivan los avisos. El panel enlaza al inventario filtrado.

En un pedido, añade una línea por lana y escribe el consumo **total del pedido**
en porcentaje de un ovillo o en ovillos. Por ejemplo, 125 % equivale a 1,25
ovillos. «Estimar consumo con IA» usa el nombre y la cantidad del pedido,
los datos de las lanas y un resumen de los patrones para proponer gramos por
lana. La conversión usa el peso registrado o 100 g si se desconoce. Puedes
aplicar la propuesta y corregirla antes de guardar.

«Descontar del inventario al guardar» es opcional e independiente del estado
del pedido. Al editar se ajusta solo la diferencia. Al desmarcarlo o borrar
el pedido se devuelven las cantidades. Los pedidos anteriores conservan sus
cantidades sin descontarlas de nuevo.

## Despliegue

Para alojar la plataforma en casa, consulta [la opción C de la guía](deploy/README.md#opción-c--un-solo-contenedor-con-sqlite).
Incluye SQLite y subidas en disco en un solo contenedor.

Push a `master` → Vercel construye y despliega (el script `vercel-build`
aplica las migraciones antes del build). Base de datos en Neon y ficheros en
Vercel Blob, ambos gestionados desde el dashboard de Vercel. Guía completa
paso a paso en [deploy/README.md](deploy/README.md).

## Variables de entorno

Ver [.env.example](.env.example). Las claves de IA (`ANTHROPIC_API_KEY`, …) solo
se usan en el servidor; el proveedor y modelo se eligen con `AI_PROVIDER` y
`AI_MODEL` sin tocar código.

## Estructura

```
src/
├── app/[locale]/(public)/   # galería pública + login
├── app/[locale]/dashboard/  # zona protegida (pedidos, gastos, materiales, patrones)
├── app/api/                 # auth, subida y servicio de ficheros
├── components/              # ui (shadcn), theme, dashboard
├── i18n/                    # config next-intl (es/en)
├── lib/                     # prisma, auth, money, validations, files, ai/
└── proxy.ts                 # protección de rutas + routing de locale
prisma/                      # schema, migraciones, seed
deploy/                      # guía de despliegue (Vercel + Neon + Blob)
messages/                    # es.json, en.json
```
