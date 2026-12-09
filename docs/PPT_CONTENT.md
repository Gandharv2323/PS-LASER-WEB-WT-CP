# PPT content: PS Laser Web Platform (20 slides)

## How to use this file

1. Open a new Claude chat.
2. Attach this file, all the images in `docs/ppt-assets/`, and your old presentation (.pptx, for the look only).
3. Paste this prompt:

> Make a PowerPoint of exactly 20 slides from PPT_CONTENT.md. Use my old presentation only for the visual style: dark title slide, small orange section label above each heading, Vishwakarma logo at top left, footer bar "BRACT'S, Vishwakarma Institute of Technology, Pune-37". Take all text, numbers and names only from PPT_CONTENT.md, not from the old presentation, because the project has changed. Insert the images named on each slide. No text may overflow its box or overlap the footer: reduce the amount of text per box or the font size instead, but keep body text at 14 pt or more. Do not add features, numbers or references that are not in the file.

---

## Slide 1: Title
**Label:** CS3111 WEB TECHNOLOGIES · CAPSTONE PROJECT
**Title:** PS Laser Web Platform
**Subtitle:** A Multi-Stack Web System for Lead Generation and Quotation in a Laser-Cutting Job Shop

Three columns:
- **System:** 4 applications + 2 data stores, one shared MySQL schema, one written contract
- **Domain and course:** Sheet-metal and CNC laser-cutting job shop, Velu, Bhor, Pune. Dept. of Computer Engineering, VIT Pune, AY 2026-27
- **Team (Group K4):** Vishal Sharma, Gaurav Shende, Rivan Shetty, Gandharv Shinde

## Slide 2: Introduction
**Label:** INTRODUCTION · **Heading:** From website visitor to quotation

Four boxes:
- **Bring leads:** A mobile-friendly website with local search basics and WhatsApp "Get Quote" buttons.
- **Capture leads:** An enquiry form that takes the requirement and the drawing file.
- **Give quotations:** An instant indicative price from part details, which can be saved as a numbered quotation.
- **Live:** The website runs at pslaser.online.

## Slide 3: Problem statement
**Label:** PROBLEM STATEMENT · **Heading:** Four problems in winning a customer

- **P1** The shop needs to be found online and show its machines and services on a phone
- **P2** Requirements and drawings arrive unstructured by phone and chat, so leads are hard to follow up
- **P3** No quick way to give a quotation from part details
- **P4** Different technology stacks must stay consistent on one data model

## Slide 4: Aim
**Label:** AIM
**Large text:** Design and implement a web platform that brings in customer leads, captures their requirements with drawing files and turns them into quotations.

Four columns: **Attract** (website, local SEO, WhatsApp) · **Capture** (enquiry and drawing) · **Quote** (instant price, numbered quotation) · **Secure** (login, roles, validation)

## Slide 5: Objectives
**Label:** OBJECTIVES · **Heading:** Six testable objectives

- **O1** A mobile-friendly website with search-engine basics that invites enquiries
- **O2** Lead capture with validated drawing upload and private file storage
- **O3** One quotation formula giving the same result in TypeScript, Java and PHP
- **O4** REST APIs with JWT login (Spring Boot) accepted by Node.js
- **O5** Advanced React: TypeScript, static rendering, hooks, state library, performance tuning
- **O6** Verification by automated tests and cross-stack comparison

## Slide 6: Foundations
**Label:** LITERATURE REVIEW · **Heading:** Foundations used, and the integration gap

| Source | Applied in the platform |
|---|---|
| Fielding 2000 (REST) | Resource URLs, HTTP verbs, status codes |
| Krasner and Pope 1988 (MVC) | Controller, service, repository |
| RFC 7519 / 7518 (JWT, HS256) | One token for Spring and Node.js |
| Provos and Mazières 1999 | bcrypt password hashes |
| OWASP Top 10:2021 | Access control, validation, CSRF, rate limit |
| DeMarco 1978; Gane and Sarson 1979 | Data flow diagrams |

**Gap box:** The challenge is engineering integration: leads and quotations handled consistently across three languages on one database. It is not new research.

## Slide 7: Technology stack
**Heading:** Technology stack by layer

| Layer | Used |
|---|---|
| Languages | TypeScript, JavaScript, Java 21, PHP 8.2, SQL, HTML, CSS |
| Presentation | Next.js 16, React 19, Bootstrap 4, Zustand, PHP pages |
| Application | Spring Boot 3.5, Node.js 24 with Express 5 |
| Data | MySQL/MariaDB (9 tables), MongoDB (activity log), private file storage |
| Security | JWT, bcrypt, CSRF token, CORS allow-list, validation, rate limit |
| Tools and hosting | npm, Maven, JUnit 5, node:test, Postman, Git, GitHub, Vercel |

## Slide 8: System architecture
**Label:** SYSTEM ARCHITECTURE · **Heading:** Presentation, API and data tiers
**Image (large):** `architecture.png`
**One line below:** The website calls both APIs; the PHP application talks to MySQL directly.

## Slide 9: DFD Level 0
**Label:** DFD LEVEL 0 · **Heading:** Context diagram: one process, three entities
**Image (large):** `dfd-level0.png`

## Slide 10: DFD Level 1
**Label:** DFD LEVEL 1 · **Heading:** Six processes, seven data stores
**Image (large):** `dfd-level1.png`

## Slide 11: DFD Level 2
**Label:** DFD LEVEL 2 · **Heading:** Process 2.0: compute estimate
**Image (large):** `dfd-level2-estimate.png`
**One line below:** Invalid input returns HTTP 400; saving the quotation is optional.

## Slide 12: Modules
**Label:** METHODOLOGY · **Heading:** Eight modules, one contract

| ID | Module | Built in |
|---|---|---|
| M1 | Website and catalogue | Next.js, Spring |
| M2 | Quotation engine | Spring, TypeScript, PHP |
| M3 | Lead capture with drawing upload | Node.js, PHP |
| M4 | Authentication and roles | Spring, Node.js |
| M5 | Events and activity log | Spring, MongoDB |
| M6 | Staff APIs and lead status | Spring, Node.js |
| M7 | Server-side PHP application | PHP, MySQL |
| M8 | Contract and data layer | CONTRACT.md, schema.sql |

**Side note:** Iterative-incremental, contract-first: one module built and verified at a time.

## Slide 13: Quotation engine
**Label:** M2 QUOTATION ENGINE · **Heading:** How a quotation is calculated

Left (code block):
```
area     = L × W / 1,000,000
weight   = area × thickness × density
material = weight × rate per kg
cutting  = cut length (m) × rate per m
piercing = pierces × pierce rate
bending  = bends × bend rate
coating  = area × 2 × coating rate
total    = per part × qty + 18% GST
```
Right (table). Caption: MS 2 mm, 500 × 300 mm, cut 1600 mm, 4 pierces, 2 bends, powder coat, qty 10

| Line | INR |
|---|---|
| Material | 176.63 |
| Cutting | 16.00 |
| Piercing | 4.00 |
| Bending | 16.00 |
| Coating | 36.00 |
| Per part | 248.63 |
| Subtotal × 10 | 2,486.30 |
| GST 18% | 447.53 |
| **Total** | **2,933.83** |

Footnote: Sample rate card. A saved quotation gets a number like PSL-Q-YYYYMMDD-####.

## Slide 14: Lead capture
**Label:** M3 LEAD CAPTURE · **Heading:** What happens to a lead

Seven small boxes in a row or two:
1. Security headers and CORS
2. Rate limit: 20 per 15 minutes
3. Upload: DXF, DWG, PDF, PNG, JPG up to 10 MB
4. Content check: first bytes of PDF, PNG, JPG
5. Field validation (zod)
6. Save to MySQL; file stored under a random name
7. Reply with enquiry id and WhatsApp link

**One line below:** Staff track each lead through the API: new → contacted → quoted → won or lost.

## Slide 15: Authentication and security
**Label:** M4 AUTHENTICATION · **Heading:** One token, two servers

Steps:
1. User sends e-mail and password to Spring.
2. Spring checks the bcrypt hash.
3. Spring returns a JWT (HS256, 8 hours, role inside).
4. Spring protects `/api/admin/**` for admin and staff.
5. Node.js verifies the same token with the shared secret.

Side box: no token → 401 · wrong role → 403 · PHP forms use a CSRF token · database access uses prepared statements or JPA

## Slide 16: Concepts used
**Label:** SYLLABUS CONCEPTS · **Heading:** Web technology concepts demonstrated

Five boxes:
- **PHP:** forms, cookies, sessions, file upload, exceptions, PDO
- **React:** components, props, state, events, refs, keys, lifecycle, routing
- **Spring Boot:** REST, Security, JPA, MongoDB, events, Actuator, testing
- **Advanced React:** TypeScript, SSG and ISR, custom hooks, Server Action, Zustand, memoisation, lazy loading
- **Node.js:** http server, Express, middleware, file system, events, static files, MySQL pool

## Slide 17: Screens
**Label:** RESULTS · **Heading:** Website, quotation and mobile view
**Images:** `screen-home.png`, `screen-estimate.png`, `screen-php.png`, and the two phone images `screen-mobile-home.png`, `screen-mobile-estimate.png`
Give each image a short caption. Large enough to read; no body text.

## Slide 18: Testing and results
**Label:** TESTING · **Heading:** Measured on 8 December 2026

Four large numbers: **14/14** Spring tests · **33/33** Node.js tests · **30.1 ms** median quotation time · **39.1 ms** 95th percentile

| Check | Result |
|---|---|
| Same total in Spring, website and PHP | INR 2,933.83 |
| End-to-end checks | 15 of 15 passed |
| Production build and type check | Passed |
| 14 pages at 360 px phone width | No sideways scrolling |

Footnote: 100 requests, one laptop, one user. Not a load test.

## Slide 19: Team contributions
**Label:** TEAM · **Heading:** Who did what

| Member | Area | Contribution |
|---|---|---|
| Gandharv Shinde | Features | Website, quotation screen, mobile layout, SEO, deployment, integration |
| Rivan Shetty | Technical: backend and security | Spring Boot API, JWT and roles, JPA and MongoDB, events, Spring tests |
| Gaurav Shende | Technical: PHP, Node.js, database | Lead capture API, upload, PHP quotation app, schema, validation, Node tests |
| Vishal Sharma | Mathematical | Price formula, rate bands, rounding, GST, nesting, test case, timing statistics |

## Slide 20: Conclusion and future scope
**Label:** CONCLUSION · **Heading:** What works, and what comes next

Left, **Achieved:**
- Live website at pslaser.online with WhatsApp quote buttons
- Lead capture with drawing upload
- Quotation with the same total in three languages
- JWT shared between Java and Node.js

Middle, **Limitations:**
- Sample rate card
- Live site does not store leads yet; APIs and database run locally
- No admin screen
- Cut length is typed by hand

Right, **Future scope:**
- Host APIs and database so the live site stores leads
- Staff screen to follow up leads
- Real rate card
- Read cut length from DXF files

Bottom line: **Thank you. Questions?**
