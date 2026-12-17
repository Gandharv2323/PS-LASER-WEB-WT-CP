# PS Laser Web Platform: Project Guide

CS3111 Web Technologies · Group K4 · Vishwakarma Institute of Technology, Pune · AY 2026-27

Live website: https://pslaser.online · Code: https://github.com/Gandharv2323/PS-LASER-WEB-WT-CP

## 1. The project in one minute

PS Laser is a sheet-metal and CNC laser-cutting job shop at Velu, Bhor, Pune. The shop needs two things from its website: **leads** (customers who get in touch) and **quotations** (a price to give them quickly).

This platform is a **lead generation and quotation system**. The path is: visitor, lead, quotation.

1. **Bring leads:** a mobile-friendly website with machines, services, local search basics (SEO) and WhatsApp "Get Quote" buttons.
2. **Capture leads:** an enquiry form that stores the customer's details and a drawing file (DXF, DWG, PDF, PNG, JPG). Staff can move each lead through new, contacted, quoted, won or lost.
3. **Give quotations:** an **indicative price** from part details (material, size, cut length, holes, bends, coating, quantity). It can be saved as a numbered quotation (`PSL-Q-YYYYMMDD-####`).
4. **Hand over to WhatsApp** for the final quote.

The same price formula is written in three languages (TypeScript, Java, PHP) and gives the same answer.

> Prices come from a **sample rate card**. Every estimate is marked indicative.

## 2. What runs where

```mermaid
flowchart LR
  U[Customer browser] --> W["Next.js website :3001"]
  U --> P["PHP estimator :8000"]
  W -->|estimate, materials| S["Spring Boot API :8081"]
  W -->|enquiry| N["Node + Express API :4000"]
  W -.->|wa.me link| WA[WhatsApp]
  S --> DB[(MySQL pslaser)]
  N --> DB
  P --> DB
  S --> M[(MongoDB activity log)]
  N --> F[[Private files: drawings, logs]]
  P --> F
```

| Part | Folder | Port | Job |
|---|---|---|---|
| Website (Next.js) | `src/` | 3001 | Company pages and the `/quote` estimator |
| PHP estimator | `backend/php-estimator` | 8000 | Estimate, enquiry form, drawing upload |
| Spring Boot API | `backend/spring-api` | 8081 | Estimate, quotes, catalogue, login (JWT) |
| Node.js API | `backend/node-api` | 4000 | Enquiries and drawing upload |
| MySQL (MariaDB) | `backend/db` | 3306 | Shared database |
| MongoDB | started by Spring | embedded | Activity log |

**On pslaser.online only the website is deployed** (Vercel). There the estimate uses the TypeScript formula, and contact goes through WhatsApp and phone. The other services run on a laptop for the demo.

## 3. Features

### Website (`:3001` and pslaser.online)
- Home, About, Engineering Services, Architectural Services, Gallery, Pattern Design, Blogs, Contact
- Instant estimate: live price while typing, presets, price breakdown, material comparison chart
- Sheet nesting preview (how many parts fit on a 3000 × 1500 mm sheet) and a parts list
- Quote cart saved in the browser, "Send all on WhatsApp"
- Machine finder with filters
- Enquiry form on the estimate page (stored through the Node API when it is running)
- Contact form on `/contact-us` (checked in the browser, then opens WhatsApp with the message; nothing is stored)
- Phone layout: bottom tab bar, quick-action buttons, image tiles
- SEO: page titles, LocalBusiness structured data, `sitemap.xml`, `robots.txt`

### PHP estimator (`:8000`)
- Estimate in millimetres or inches, save quote, download as TXT or CSV
- Enquiry form with drawing upload
- Remembers preferences (cookies) and recent estimates (session)
- Stats page and a "How PHP works" page

### Spring Boot API (`:8081`)
| Endpoint | Who | What |
|---|---|---|
| `POST /api/quotes/estimate`, `POST /api/quotes` | public | calculate, save a quote |
| `GET /api/machines`, `/api/services`, `/api/materials` | public | catalogue |
| `POST /api/auth/register`, `/api/auth/login` | public | account, JWT token |
| `GET /api/me`, `/api/me/quotes` | logged in | own profile and quotes |
| `GET /api/admin/enquiries`, `/api/admin/activity` | admin, staff | enquiries, activity log |
| `GET /actuator/health` | public | health check |

### Node.js API (`:4000`)
| Endpoint | Who | What |
|---|---|---|
| `POST /api/enquiries` | public, 20 per 15 min | enquiry with optional drawing |
| `GET /api/enquiries`, `PATCH /api/enquiries/:id` | admin, staff | list, change status |
| `GET /api/enquiries/:id/drawing` | admin, staff | download drawing |
| `GET /api/catalogue`, `/api/health` | public | catalogue, health |
| `GET /api/logs` | admin | server logs |

Staff screens are not part of the project. Staff actions are shown with Postman or curl.

## 4. The mathematics

```
area (m²)      = length × width / 1,000,000
weight (kg)    = area × thickness (mm) × density (g/cm³)
material (₹)   = weight × rate per kg
cutting (₹)    = cut length (m) × rate per metre
piercing (₹)   = pierces × rate per pierce
bending (₹)    = bends × bend rate
coating (₹)    = area × 2 sides × coating rate per m²   (only if powder coated)
per part       = sum of the five rounded lines
subtotal       = per part × quantity
GST            = subtotal × 18%
total          = subtotal + GST
```

**Worked example** (use it in the demo): Mild steel 2 mm, 500 × 300 mm, cut length 1600 mm, 4 pierces, 2 bends, powder coat, quantity 10.

| Line | ₹ |
|---|---|
| Material (0.15 m² × 2 mm × 7.85 = 2.355 kg × 75) | 176.63 |
| Cutting (1.6 m × 10) | 16.00 |
| Piercing (4 × 1) | 4.00 |
| Bending (2 × 8) | 16.00 |
| Coating (0.15 × 2 × 120) | 36.00 |
| **Per part** | **248.63** |
| Subtotal × 10 | 2,486.30 |
| GST 18% | 447.53 |
| **Total** | **2,933.83** |

Other maths in the project:
- **Rate bands:** the rate depends on the thickness range of the material.
- **Round half-up to 2 decimals:** 176.625 must become 176.63. Floating point stores it slightly low, so the code corrects this before rounding (`src/lib/api/estimate.ts`).
- **Nesting:** columns = floor((3000 + 5) / (length + 5)), rows = floor((1500 + 5) / (width + 5)), with 5 mm gap. Both rotations are tried and the larger count wins.
- **Limits:** part must fit 3000 × 1500 mm, thickness must not exceed the material maximum, quantity at least 1.

## 5. Tech stack

| Layer | Used |
|---|---|
| Languages | TypeScript, JavaScript, Java 21, PHP 8.2, SQL, HTML, CSS |
| Frontend | Next.js 16, React 19, Bootstrap 4, Zustand |
| Backend | Spring Boot 3.5, Node.js 24 with Express 5, plain PHP |
| Data | MySQL/MariaDB (9 tables), MongoDB |
| Security | JWT (HS256), bcrypt, CSRF token, CORS allow-list, input validation, rate limit, helmet |
| Tools | npm, Maven, Git, GitHub, Postman, ESLint, JUnit 5, Mockito, node:test, supertest |
| Hosting | Vercel (website), custom domain pslaser.online |

## 6. Concepts used, with where to find them

### Server-side PHP (Unit I): `backend/php-estimator`
| Concept | Where |
|---|---|
| Form handling with `$_GET`, `$_POST`, `$_SERVER` | `public/index.php`, `public/enquiry.php` |
| Cookies and sessions | `public/index.php`, `src/bootstrap.php` |
| File upload and file handling | `src/Uploader.php`, `src/EstimateLog.php`, `public/download.php` |
| Classes and custom exceptions | `src/Estimator.php`, `src/exceptions.php` |
| MySQL with PDO prepared statements | `src/Database.php` |
| E-mail validation, string and array functions | `src/functions.php`, `src/Estimator.php` |
| CSRF protection and output escaping | `src/functions.php` |

### React (Unit II): `src/`
| Concept | Where |
|---|---|
| Components, JSX, props, composition | `src/components/`, `src/features/quote/` |
| State, events, controlled forms | `features/quote/quote-calculator.tsx` |
| Parent to child and child to parent data | `features/quote/estimator.tsx` |
| Refs and keys | `features/quote/sheet-preview.tsx`, list rendering |
| Class component lifecycle | `components/advanced/error-boundary.tsx` |
| Routing | Next.js App Router, `src/app/` |

### Spring Boot (Unit IV): `backend/spring-api`
| Concept | Where (under `src/main/java/in/pslaser/api`) |
|---|---|
| REST controllers, service and repository layers | `web/`, `service/`, `repository/` |
| Dependency injection, configuration, profiles | `config/`, `application*.yml` |
| Spring Security with JWT filter, bcrypt, roles | `security/` |
| JPA entities (SQL) and MongoDB document (NoSQL) | `domain/`, `activity/` |
| Validation and global exception handling | `dto/`, `web/GlobalExceptionHandler.java` |
| Transactions | `service/` (`@Transactional`) |
| Messaging: application events, async listeners | `event/` |
| Monitoring: Actuator, custom health indicator | `monitoring/RateCardHealthIndicator.java` |
| Testing and Postman | `src/test/`, `postman/` |
| Build tool | Maven wrapper, `pom.xml` |

### Advanced React and TypeScript (Unit V): `src/`
| Concept | Where |
|---|---|
| Strict types, unions, generics | `lib/api/types.ts`, `lib/api/validate.ts` |
| Static rendering and revalidation (SSG, ISR) | `app/(classic)/quote/page.tsx`, `blogs/[slug]/page.tsx` |
| `useReducer`, context, compound components | `features/quote/quote-reducer.ts`, `estimator.tsx` |
| Custom hooks, debounce, request cancel | `hooks/` |
| Server Action, `useActionState`, `useOptimistic` | `features/quote/actions.ts`, `enquiry-panel.tsx` |
| State library with persistence (Zustand) | `store/quote-store.ts` |
| Performance: `memo`, `useMemo`, `useTransition`, `useDeferredValue`, lazy loading, virtual list | `features/quote/`, `components/advanced/virtual-list.tsx` |
| Portal, error boundary, profiler | `components/advanced/` |
| Backend-for-frontend route with offline fallback | `app/api/estimate/route.ts`, `lib/api/spring.ts` |

### Node.js (Unit VI): `backend/node-api`
| Concept | Where (under `src`) |
|---|---|
| Plain `http` server | `raw-server.js` |
| Express routing and middleware chain | `app.js`, `routes/`, `middleware/` |
| npm and modules | `package.json` |
| File system and streams | `utils/file-logger.js`, `routes/logs.js` |
| Static files | `public/` served by `express.static` |
| `EventEmitter` | `events/enquiry-events.js` |
| `os` module | `routes/health.js` |
| MySQL connection pool | `db/pool.js` |
| Upload, validation, JWT check, rate limit | `middleware/` |

### Web basics across the project
HTTP methods and status codes, REST, JSON, responsive design with media queries, accessibility labels, SEO, Git and GitHub, domain and deployment.

## 7. How to run (Windows)

```
C:\xampp\mysql_start.bat
```
First time only, load the database:
```
mysql -uroot --default-character-set=utf8mb4 < backend/db/schema.sql   # safe to re-run; reset-dev.sql wipes (dev only)
mysql -uroot --default-character-set=utf8mb4 pslaser < backend/db/seed.sql
```
Then one terminal each:
```
cd backend/spring-api  &&  mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev,mongo-embedded"
cd backend/node-api    &&  npm install && npm start
npm install && npm run dev -- -p 3001
C:\xampp\php\php.exe -S localhost:8000 -t backend/php-estimator/public
```
Spring takes the longest to start. The staff test login is in `backend/db/SEED_CREDENTIALS.md` (kept on the laptop, not on GitHub).

## 8. Demo script

Start all services **before** the demo and keep the tabs open.

**Short run (about 5 minutes):** steps 1, 2, 3, 5, 7.
**Full run (about 10 minutes, double time):** all steps.

| # | Show | Do | Say | Who | Time |
|---|---|---|---|---|---|
| 1 | pslaser.online on a phone | scroll home, use the bottom tabs | live site, mobile layout, SEO | Gandharv | 1 min |
| 2 | `localhost:3001/quote` | enter the worked example | live estimate, same total ₹2,933.83, breakdown | Vishal | 2 min |
| 3 | `localhost:8000` | same values in PHP | second language, same answer; CSRF, session, cookie | Gaurav | 1.5 min |
| 4 | `localhost:8000/enquiry.php` | send an enquiry with a PDF | upload checks, file stored privately | Gaurav | 1 min |
| 5 | Postman | login on `:8081`, copy token, call `GET :4000/api/enquiries` without and with it | 401 without token, 200 with it; one JWT works on Java and Node | Rivan | 2 min |
| 6 | `localhost:4000` and `localhost:8081/actuator/health` | open both | API docs page, health monitoring | Rivan | 1 min |
| 7 | GitHub and the code | open the folders | structure, tests, Git history | Gandharv | 1 min |
| 8 | phpMyAdmin `localhost/phpmyadmin`, database `pslaser` | refresh `enquiries`, `uploads`, `quotes` after sending an enquiry | where each thing is saved (section 12) | Gaurav | 1 min |

If Spring is stopped, the website still estimates and shows "Offline estimate". That is a good point to show fault tolerance.

## 9. Team contributions

| Member | Main area | Work | Also covers |
|---|---|---|---|
| **Gandharv Shinde** | Features | Website pages, estimator screen, quote cart, machine finder, mobile layout | SEO, Vercel deployment and domain, GitHub repository, integration of the services |
| **Rivan Shetty** | Technical: Java backend and security | Spring Boot API, JWT login and roles, JPA and MongoDB, events | `robots.txt`, Postman collection, health monitoring, Spring tests |
| **Gaurav Shende** | Technical: PHP, Node.js and database | Node enquiry API, drawing upload, PHP estimator, MySQL schema and seed data | Input validation, CSRF, rate limit, Node tests, end-to-end checking |
| **Vishal Sharma** | Mathematical | Price formula, rate bands, rounding rule, GST, sheet nesting | Reference test case across three languages, speed measurement and statistics, input limits, results slides |

### Questions each member should be ready for
- **Gandharv:** Why Next.js? What is SSG and ISR? How does the site work when the API is down?
- **Rivan:** What is inside a JWT? Why bcrypt? Controller, service and repository: who does what?
- **Gaurav:** How is a harmful upload stopped? What is a prepared statement? What is middleware?
- **Vishal:** Why round each line? What are median and p95? How is parts-per-sheet calculated?

## 10. Testing and results (8 December 2026)

| Check | Result |
|---|---|
| Spring Boot tests (JUnit) | 14 of 14 passed |
| Node.js tests (`node:test`) | 33 of 33 passed |
| TypeScript type check and production build | passed |
| Same total from Spring, website and PHP | ₹2,933.83 |
| End-to-end checks (pages, estimate, quote, login, enquiry, upload form) | 15 of 15 passed |
| Estimate API response time, 100 requests | median 30.1 ms, 95th percentile 39.1 ms |
| Phone width 360 px, 14 pages | no sideways scrolling |

Response time was measured on one laptop with one user. It is not a load test.

## 11. Limitations and future work

- Rate card is sample data; real prices are needed before customers rely on it.
- Cut length and pierces are typed by hand; reading them from the DXF file is future work.
- Only the website is online; hosting the APIs and database is future work.
- Staff have API access only, with no admin screen.
- Two requests saving a quote at the same instant can get the same quote number, and one fails.
- The embedded MongoDB log is cleared on restart.
- A new enquiry is only saved. Nobody is told by e-mail or WhatsApp automatically.
- On pslaser.online no lead is stored and no file can be uploaded; cookies and sessions exist only in the PHP app (section 13).
- The local database still holds old test rows and some tables from removed apps.

## 12. Where data is saved

| What | Where | Written by |
|---|---|---|
| Enquiry (name, phone, message, source, status) | MySQL `pslaser`, table `enquiries` | Node (:4000), PHP (:8000) |
| Drawing details (original name, stored path, size) | MySQL, table `uploads`, linked by `enquiry_id` | Node, PHP |
| **Drawing file itself** | Node: disk (`backend/node-api/storage/uploads/`, default) or an S3-compatible bucket (`STORAGE_DRIVER=s3`); PHP: disk `backend/php-estimator/storage/uploads/`, random file name, outside the public folder | Node, PHP |
| Saved quotation (`PSL-Q-...`) | MySQL, table `quotes` | Spring (:8081), PHP |
| Rates by thickness band | MySQL, table `rates` (read by Spring and PHP on every request) | changed only with SQL |
| Material density, machines, services | MySQL, tables `materials`, `machines`, `services` | read only |
| GST, bend rate, powder-coat rate | MySQL, table `settings` | read only |
| Admin user (bcrypt password) | MySQL, table `users` | Spring |
| Activity log (quote saved, login) | MongoDB (embedded in Spring) | Spring events |
| Request and event logs | Files in `storage/logs/` of Node and PHP | Node, PHP |
| Quote cart and tips on the website | Browser `localStorage` | website |

Prices are **not live market prices**. They are rows in `rates`, marked `is_sample = 1`. Change a row and the PHP app and Spring show the new price without a code change. The website's offline copy is fixed in code.

Useful SQL for the demo:

```
SELECT e.id, e.name, e.source, e.status, u.original_name, u.stored_path
FROM enquiries e LEFT JOIN uploads u ON u.enquiry_id = e.id ORDER BY e.id DESC;
SELECT source, COUNT(*) FROM enquiries GROUP BY source;
SELECT quote_no, customer_name, amount_inr, source FROM quotes ORDER BY id DESC;
SELECT * FROM rates ORDER BY material_code, thickness_from_mm;
```

## 13. Validation, cookies, sessions and file upload

| Topic | Where it is used | Live on pslaser.online? |
|---|---|---|
| **Validation: estimate** | website `lib/api/estimate.ts`, Spring annotations (`@NotNull @Positive @DecimalMax`), PHP `Estimator.php` | yes (website) |
| **Validation: enquiry** | website forms, Node zod (`schemas/enquiry-schemas.js`), PHP `validate_enquiry()` | forms only; no server check |
| **Cookies and sessions** | PHP app only: session cookie `PSLASER_EST`, `pref_material`, `pref_units`, CSRF token | no |
| **Browser storage** | website `localStorage` (quote cart, tips) | yes |
| **File upload** | Node (`middleware/upload.js`, multer) and PHP (`src/Uploader.php`, `finfo`); types DXF, DWG, PDF, PNG, JPG, up to 10 MB, random name | no, there is no upload field |

Spring Boot does not handle file upload. The live website can only take a lead through WhatsApp and phone; storing leads, sessions and uploads is shown on the laptop.

## 14. How the APIs work

An API is a program that answers HTTP requests with JSON. Three paths matter:

```
Estimate:  browser -> Next.js /api/estimate -> Spring /api/quotes/estimate -> MySQL rates -> JSON
           (Spring down: the website uses its own TypeScript formula, marked "offline")
Enquiry:   browser -> Next.js Server Action -> Node /api/enquiries -> MySQL + storage/uploads
Login:     email + password -> Spring -> JWT (HS256, 8 hours)
           the same token is checked by Spring /api/admin/** and by Node /api/enquiries (staff)
```

Status codes to show: 200 or 201 success, 400 invalid input, 401 no token, 403 wrong role, 429 too many requests.

## 15. Security controls, checked on 9 December 2026

| Control | Where | Result of the check |
|---|---|---|
| JWT (HS256) | Spring `security/`, Node `middleware/auth.js` | no token: 401; fake token: 401, on both servers |
| bcrypt | Spring `SecurityConfig` (`BCryptPasswordEncoder`, cost 10) | password stored as a hash |
| CSRF token | PHP `csrf_valid()` with `hash_equals` | POST without token: "session had expired, nothing was sent" |
| CORS allow-list | Node `middleware/cors.js`, Spring `SecurityConfig` | `localhost:3001` allowed; an unknown origin gets no allow header (Node) or 403 (Spring) |
| Validation | Spring annotations, Node zod, PHP functions | bad input: 400 with field messages |
| Rate limit | Node `middleware/rate-limit.js`, 20 per 15 minutes | covered by an automated test (429) |
| Security headers | Node `helmet` | CSP, HSTS, `X-Frame-Options`, `nosniff` present |
| Upload checks | Node and PHP | `.exe` rejected (400); a fake `.pdf` rejected because its content does not match (400); 11 MB rejected (413) |
| Private files | `storage/` outside the public folder | `/storage/uploads/...` answers 404 on Node and PHP |
| Cookie flags | PHP session cookie | `HttpOnly`, `SameSite=Lax` |
| SQL injection | PHP PDO prepared statements, Spring JPA | no string-built queries |
