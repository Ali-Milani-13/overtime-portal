# Overtime Portal

A role-based overtime management portal. Staff submit overtime, managers and HR review it, finance archives it, and administrators run the organisation. The interface is available in English, Russian and Ukrainian, with a full dark mode.

The frontend is a Next.js application. It talks to an ASP.NET Core API, which stores data in SQL Server.

## Architecture

The browser never calls the API directly. It calls same-origin `/api` paths, and Next.js rewrites those to the backend. That keeps the API origin in one server-side variable and avoids CORS.
 
```mermaid
flowchart LR
    Browser["Browser"]
    Next["Next.js 15<br/>App Router"]
    API["ASP.NET Core API"]
    DB["SQL Server"]

    Browser -->|"pages, cookies"| Next
    Browser -->|"fetch /api/..."| Next
    Next -->|"rewrite to API_ORIGIN"| API
    API --> DB
```

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant D as Database

    U->>F: Username and password
    F->>A: POST /api/auth/login
    A->>D: Check credentials
    A-->>F: Verification code (shown in the browser)
    U->>F: Enter code
    F->>A: POST /api/auth/verify
    A-->>F: JWT
    F->>F: Store token (cookie + local storage)
    U->>F: Open a protected page
    F->>F: Middleware checks the cookie
    F->>A: Request with Authorization header
    A-->>F: Data
```

## Stack

| Layer | Technology |
|---|---|
| UI | Next.js 15 (App Router), React 19 |
| Styling | Tailwind CSS 4, custom dark-mode overrides |
| Language | English, Russian, Ukrainian (phrase dictionary + DOM walker) |
| Auth | JWT, with a one-time code shown in the browser |
| Backend | ASP.NET Core, Entity Framework Core, SQL Server |
| Hosting | Frontend on Vercel, API on MonsterASP |

## Roles

| Role | Area | Main work |
|---|---|---|
| Administrator | `/admin` | Users, organisation, settings, logs, signatures |
| HR | `/hr` | Employees, overtime levels, notices, overview |
| Manager | `/manager` | Team overtime and notices |
| Finance | `/finance` | Overtime review and archive |
| Employee | `/employee` | Own overtime requests and profile |

Middleware reads the token cookie and redirects a user who opens a route their role cannot access. The API enforces the same rules with the JWT.

## Project structure

```
app/
  (auth)/          Login and verification
  (panel)/         Role areas (admin, hr, manager, finance, employee)
  layout.tsx       Root layout, providers, theme
components/        Shared UI, tables, forms, shell, theme and language controls
context/           Language and theme providers
libs/
  api/             HTTP client and typed API calls
  auth/            Session, token, cookie
  enums/           Roles and labels
  i18n/            Phrase dictionary, translator, DOM applicator
  excel/           Exports
middleware.ts      Route guard for protected areas
next.config.ts     Rewrites /api and /uploads to the backend
```

## Local development

Requirements: Node.js 20+, and a running API.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Create `.env.local` in the project root:

```env
API_ORIGIN=http://localhost:5075
```

No trailing slash. The rewrite in `next.config.ts` appends `/api` itself. Restart the dev server after changing it.

## Deployment

The frontend is intended for Vercel. Set one environment variable on the project:

```env
API_ORIGIN=http://meridian-api.runasp.net
```

Vercel builds and runs Next.js, so the rewrite and the middleware both work. Do not set `NEXT_PUBLIC_API_URL` unless you want the browser to call the API directly; the default `/api` path is what the rewrite expects.

### Vercel steps

1. Push this repository to GitHub.
2. Import it on [vercel.com](https://vercel.com).
3. Add `API_ORIGIN` with the hosted API origin.
4. Deploy.

Sign in with the administrator account configured on the API.

## Languages

The language switcher offers English, Russian and Ukrainian. Translations live in `libs/i18n/phrases.json`. Shared components call a translator, and a DOM walker covers remaining text. Excel exports stay in English.

## Theme

Light and dark modes are toggled from the shell. The choice is stored on the `html` element so the page does not flash on load. Dark-mode rules are in `app/ui-refinement.css`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |

## Notes

- `.env`, `.env.local` and `.env.development` are ignored. Set `API_ORIGIN` on the host instead.
- The API origin must be reachable from the Next.js server. The browser only talks to the frontend origin.
- Demo staff are created only when the API runs in Development. A Production API has the bootstrap administrator only.
