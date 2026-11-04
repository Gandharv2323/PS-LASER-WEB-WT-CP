// Full SDG report content for the PS Laser Web Platform. Every claim about the project comes from the repository and its docs;
// evidence tags: [V] verified by running/measuring, [S] present in source/docs but not run for this report, [P] proposed.
// SDG impact is described as contribution potential. No outcome has been measured and none is claimed.

export const meta = {
  title: 'Sustainable Development Goals (SDG) Report',
  subtitle: 'PS Laser Web Platform: alignment with SDG 9, SDG 8 and SDG 4',
  course: 'CS3111 Web Technologies · Department of Computer Engineering · AY 2026-27',
  institute: 'Vishwakarma Institute of Technology, Pune-411037, Maharashtra, India',
  date: '31 October 2026',
  team: ['Rivan Shetty', 'Gaurav Shende', 'Vishal Sharma', 'Gandharv Shinde'],
  guide: 'Course faculty: Dr. Rahul B. Diwate',
};

const col = { 1: 'E5243B', 2: 'DDA63A', 3: '4C9F38', 4: 'C5192D', 5: 'FF3A21', 6: '26BDE2', 7: 'FCC30B', 8: 'A21942', 9: 'FD6925', 10: 'DD1367', 11: 'FD9D24', 12: 'BF8B2E', 13: '3F7E44', 14: '0A97D9', 15: '56C02B', 16: '00689D', 17: '19486A' };
const chip = (n) => `[[${col[n]}|${n}]]`;
const goals = ['No Poverty', 'Zero Hunger', 'Good Health and Well-being', 'Quality Education', 'Gender Equality', 'Clean Water and Sanitation', 'Affordable and Clean Energy', 'Decent Work and Economic Growth', 'Industry, Innovation and Infrastructure', 'Reduced Inequalities', 'Sustainable Cities and Communities', 'Responsible Consumption and Production', 'Climate Action', 'Life Below Water', 'Life on Land', 'Peace, Justice and Strong Institutions', 'Partnerships for the Goals'];
const fit = { 4: 'Supporting', 8: 'Secondary', 9: 'Primary', 12: 'Potential (future)' };

export const body = [
  // ------------------------------------------------------------------------------------------------ 1
  { t: 'h1', text: '1. Executive Summary' },
  { t: 'p', text: 'PS Laser Web Platform is a web system built for PS Laser, a sheet-metal and CNC laser-cutting job shop at Velu, Bhor, Pune. It gives the shop a public website, an instant indicative cost estimator, an enquiry form with drawing upload, order tracking and a staff back office. It was developed as the CS3111 *Web Technologies* project and covers all six units of the syllabus.' },
  { t: 'p', text: 'This report relates the project to the United Nations Sustainable Development Goals. Of the 17 goals, three apply to the project and are examined in detail: **SDG 9 (Industry, Innovation and Infrastructure)** as the primary goal, **SDG 8 (Decent Work and Economic Growth)** as the secondary goal and **SDG 4 (Quality Education)** as a supporting goal. Other goals were considered and are not claimed (Section 5.3). The report keeps apart what the software does today from the impact it could have, because the platform has not been deployed or piloted and no outcome has been measured.' },
  { t: 'table', caption: 'Table 1. SDG alignment at a glance', head: ['SDG', 'Goal', 'Fit', 'Basis in the project'], widths: [8, 30, 14, 48], rows: [
    [chip(9), goals[8], fit[9], 'Digitises quoting, enquiry handling and job tracking for a small manufacturing workshop'],
    [chip(8), goals[7], fit[8], 'Technology upgrade that can raise productivity and help a small enterprise reach customers'],
    [chip(4), goals[3], fit[4], 'Students built a real, multi-technology system with documented, tested code'],
  ] },

  // ------------------------------------------------------------------------------------------------ 2
  { t: 'h1', text: '2. Introduction to the Sustainable Development Goals' },
  { t: 'h2', text: '2.1 What the SDGs are' },
  { t: 'p', text: 'The Sustainable Development Goals are 17 goals with 169 targets adopted by all United Nations member states in 2015 as part of the 2030 Agenda for Sustainable Development [1]. They form a shared plan for people, planet and prosperity and are meant to be reached by 2030. Progress is followed through a global indicator framework [3]. The goals are integrated: action in one area affects the others, and business, universities and individuals are all expected to contribute.' },
  { t: 'h2', text: '2.2 The 17 goals' },
  { t: 'table', caption: 'Table 2. The 17 Sustainable Development Goals (official goal colours)', head: ['No.', 'Goal', 'No.', 'Goal'], widths: [7, 43, 7, 43], rows: [
    ...Array.from({ length: 9 }, (_, i) => [chip(i + 1), goals[i], i + 10 <= 17 ? chip(i + 10) : '', i + 10 <= 17 ? goals[i + 9] : '']),
  ] },
  { t: 'h2', text: '2.3 The SDGs in India' },
  { t: 'p', text: 'India follows the 2030 Agenda through national and state programmes. NITI Aayog is the government\'s nodal body for the SDGs and publishes the SDG India Index to compare states [4]. National initiatives such as Digital India and Make in India are relevant background for SDG 9 and SDG 8. This report does not claim that the project contributes to any national index; it only describes how a small project relates to the goals.' },
  { t: 'h2', text: '2.4 Purpose and scope of this report' },
  { t: 'ul', items: [
    'Explain which SDGs the PS Laser Web Platform relates to and why.',
    'Link each claim to a feature in the code and to an evidence tag.',
    'State the limits of the claim, propose how impact could be measured, and recommend next steps.',
  ] },

  // ------------------------------------------------------------------------------------------------ 3
  { t: 'h1', text: '3. Project Background' },
  { t: 'h2', text: '3.1 The business and the problem' },
  { t: 'p', text: 'PS Laser works with two fiber lasers (3 kW and 1.5 kW), a 175 t CNC press brake, Amada 32 t and 16 t turret punches, a handheld laser welder and a powder-coating plant. Laser-cutting capacity is mild steel 16 mm, stainless steel 12 mm, aluminium 8 mm, brass 4 mm and copper 4 mm. The shop\'s published customer channels are telephone and WhatsApp.' },
  { t: 'p', text: 'Requests that arrive this way have to be priced by hand, drawings stay in chat attachments, and customers cannot see where a job is. These problems are specific to this shop and are not presented as an industry-wide statistic.' },
  { t: 'h2', text: '3.2 Objectives' },
  { t: 'ol', items: [
    'Show the shop\'s real machines, services and contacts on a responsive website.',
    'Give an instant, clearly labelled indicative price from a rate card the owner controls.',
    'Capture enquiries and drawing files as structured records.',
    'Let customers follow a job through seven stages with an order number and phone number.',
    'Give staff role-based screens to manage rates, enquiries and jobs.',
    'Build the system with the technologies of the CS3111 syllabus and verify it with tests.',
  ] },
  { t: 'h2', text: '3.3 Stakeholders' },
  { t: 'table', caption: 'Table 3. Stakeholders and interest', head: ['Stakeholder', 'Interest', 'Role in the system'], widths: [24, 44, 32], rows: [
    ['Shop owner and partners', 'More enquiries, faster quotes, a better public image', 'Decides rates; uses the admin application'],
    ['Shop staff', 'Fewer manual messages, clear job status', 'Admin or staff role in the back office'],
    ['Customers (buyers of fabricated parts)', 'Quick price, easy enquiry, visible progress', 'Website users (no account needed for tracking)'],
    ['Student team', 'Skills and a working project', 'Designed, built and tested the system'],
    ['Faculty and institute', 'Quality learning outcomes', 'Evaluation and guidance'],
  ] },

  // ------------------------------------------------------------------------------------------------ 4
  { t: 'h1', text: '4. Project Description' },
  { t: 'h2', text: '4.1 System components' },
  { t: 'table', caption: 'Table 4. Components (verified as running on 28–29 October 2026) [V]', head: ['Component', 'Technology', 'Role'], widths: [30, 34, 36], rows: [
    ['Next.js Web Application', 'Next.js 16, React 19, TypeScript', 'Public site, /quote estimator, /track order tracking, staff board'],
    ['Spring Boot Core API', 'Spring Boot 3.5, Java 21, JPA, JWT', 'Estimate, quotes, tracking, login, work-order API'],
    ['Node.js Enquiry API', 'Node 24, Express 5', 'Enquiry and drawing upload'],
    ['Laravel Admin Application', 'Laravel 12, PHP 8.2', 'Rates, machines, enquiries, work orders'],
    ['React Portal, PHP Estimator, Servlet/JSP Desk', 'React/Redux, PHP, Servlets/JSP', 'Syllabus demonstrations of the same business functions'],
    ['MySQL database (pslaser)', 'MariaDB 10.4', 'Shared data store'],
  ] },
  { t: 'h2', text: '4.2 Key functions' },
  { t: 'ul', items: [
    '**Instant estimate:** material, thickness, size, cut length, pierces, bends, powder coat and quantity give a cost breakdown, GST and total, labelled "Indicative".',
    '**Enquiry capture:** form with optional drawing (DXF, DWG, PDF, PNG, JPG up to 10 MB) stored privately.',
    '**Order tracking:** order number and phone number return a seven-stage timeline (received to dispatched).',
    '**Back office:** role-based screens for rates, machines, services, enquiries and work orders, with an audit table.',
    '**Resilience:** an offline estimate and demo data are shown, and labelled, when an API is unreachable.',
  ] },
  { t: 'h2', text: '4.3 Verified results' },
  { t: 'p', text: 'The same formula is implemented in PHP, Java and TypeScript. For the reference part (mild steel, 2 mm, 500 × 300 mm, cut length 1600 mm, 4 pierces, 2 bends, powder coat, quantity 10) every implementation returned **INR 2,933.83** [V]. Node.js tests passed 33 of 33 and Laravel tests 8 of 8 on 18 October 2026 [V]. The estimate API had a median latency of 18.6 ms over 100 requests on a development PC (21 October 2026, localhost, single client) [V]. The rates in the database are **sample values** (`rates.is_sample = 1`), not the shop\'s real prices.' },

  // ------------------------------------------------------------------------------------------------ 5
  { t: 'h1', text: '5. SDG Selection and Justification' },
  { t: 'h2', text: '5.1 Method' },
  { t: 'p', text: 'For each candidate goal we asked: which official target does a feature relate to, which feature in the code supports it, and is that feature implemented, verified or only proposed? A goal is "primary" when several implemented features support it, "secondary" when the link is real but weaker, "supporting" when it comes from the project process, and "potential" when it depends on future work. Wording of goals and targets follows the UN source [2].' },
  { t: 'h2', text: '5.2 Selected goals' },
  { t: 'table', caption: 'Table 5. Selected goals and reason', head: ['SDG', 'Goal', 'Level', 'Why it was selected'], widths: [8, 28, 14, 50], rows: [
    [chip(9), goals[8], 'Primary', 'The core of the project is technology infrastructure for a small manufacturing enterprise'],
    [chip(8), goals[7], 'Secondary', 'Digital tools for productivity and market access for a small business'],
    [chip(4), goals[3], 'Supporting', 'The project is a learning vehicle for technical skills'],
  ] },
  { t: 'h2', text: '5.3 Goals considered and not claimed' },
  { t: 'table', caption: 'Table 6. Goals considered but not claimed', head: ['SDG', 'Goal', 'Reason it is not claimed'], widths: [8, 30, 62], rows: [
    [chip(5), goals[4], 'The system collects no gender data and was not designed for equality outcomes'],
    [chip(10), goals[9], 'No feature targets disadvantaged groups; no accessibility audit has been done'],
    [chip(11), goals[10], 'No urban-planning or community component'],
    [chip(12), goals[11], 'A material-weight cost model and a nesting preview exist, but the preview is a visual aid and no waste reduction is measured; a possible future link if real nesting optimisation and scrap tracking are added'],
    [chip(13), goals[12], 'No energy or emissions measurement; hosting footprint was not assessed'],
    [chip(17), goals[16], 'Collaboration with the shop and open-source tools exist, but no formal partnership outcome is reported'],
  ] },

  // ------------------------------------------------------------------------------------------------ 6
  { t: 'h1', text: '6. Detailed SDG Mapping' },
  { t: 'h2', text: '6.1 SDG 9: Industry, Innovation and Infrastructure (primary)' },
  { t: 'p', text: '*Build resilient infrastructure, promote inclusive and sustainable industrialization and foster innovation* [2].' },
  { t: 'table', caption: 'Table 7. SDG 9 targets, indicators and project contribution', head: ['Target', 'Official global indicator (national level)', 'Project contribution', 'Evidence'], widths: [9, 28, 41, 22], rows: [
    ['9.3', '9.3.1 Share of small-scale industries in industry value added; 9.3.2 share of small-scale industries with a loan or credit line', 'Makes a small workshop discoverable online, captures enquiries with drawings, keeps the WhatsApp channel customers already use', '[V] 14 pages return 200; [V] Node suite 33/33'],
    ['9.5', '9.5.1 R&D expenditure as a share of GDP; 9.5.2 researchers per million people', 'Upgrades the workshop\'s technology: instant estimate, job tracking with live status push, admin back office', '[V] INR 2,933.83 on four stacks; [S] live push implemented, end-to-end test not run'],
    ['9.c', '9.c.1 Share of the population covered by a mobile network, by technology', 'Mobile-first responsive pages; low-bandwidth WhatsApp channel; open-source stack without licence cost', '[S] responsive CSS, package manifests'],
  ] },
  { t: 'p', text: '**Resilience and infrastructure quality.** If the Spring API is unreachable the site computes the same formula in TypeScript and labels it "Offline estimate" [S]. Security basics include JWT (HS256, 8 hours), bcrypt hashes, CSRF tokens, upload type checks and a rate limit on the enquiry form [S]; calls to admin endpoints without a token returned 401 on 22 October 2026 [V]. A shared contract (`services/CONTRACT.md`) keeps all services consistent [S].' },
  { t: 'note', text: 'The official indicators are national or global measures. A single workshop project cannot move them; they are listed so the link to the framework is clear. Project-level indicators are proposed in Section 9.' },

  { t: 'h2', text: '6.2 SDG 8: Decent Work and Economic Growth (secondary)' },
  { t: 'p', text: '*Promote sustained, inclusive and sustainable economic growth, full and productive employment and decent work for all* [2].' },
  { t: 'table', caption: 'Table 8. SDG 8 targets, indicators and project contribution', head: ['Target', 'Official global indicator (national level)', 'Project contribution', 'Evidence'], widths: [9, 28, 41, 22], rows: [
    ['8.2', '8.2.1 Annual growth rate of real GDP per employed person', 'A price indication in seconds and one place for enquiries and job status can reduce repeated clerical work; time saved is not measured', '[S] estimator and admin screens'],
    ['8.3', '8.3.1 Share of informal employment in total employment', 'An online presence and enquiry pipeline for a small enterprise without buying commercial software', '[S] public site, enquiry API'],
    ['Decent work', 'Not an indicator; descriptive link', 'Role-based screens (admin and staff; only admin can delete or change estimator settings) replace ad-hoc messages; tracking supports transparent communication', '[V] Laravel suite 8/8'],
  ] },
  { t: 'note', text: 'Limit: no pilot with the shop was run, so no productivity, revenue or employment effect is reported. The shop\'s enterprise category (micro, small or medium) is not documented in the project sources and is not stated here.' },

  { t: 'h2', text: '6.3 SDG 4: Quality Education (supporting)' },
  { t: 'p', text: '*Ensure inclusive and equitable quality education and promote lifelong learning opportunities for all* [2]. Target 4.4 concerns relevant technical skills for employment and entrepreneurship; the related global indicator is 4.4.1 (share of youth and adults with ICT skills, by type of skill).' },
  { t: 'table', caption: 'Table 9. Skills practised by building the platform', head: ['Skill area', 'What the team practised', 'Evidence'], widths: [24, 50, 26], rows: [
    ['Server-side web', 'PHP and Laravel (MVC, Eloquent, validation, middleware); Servlets/JSP (life cycle, sessions, JDBC)', '[S] `docs/syllabus/unit-1-*.md`, `unit-3-*.md`'],
    ['APIs and security', 'Spring Boot REST, JPA, JWT, MongoDB, STOMP; Node.js and Express', '[S] `unit-4-*.md`, `unit-6-*.md`'],
    ['Modern front end', 'React, Redux Toolkit, TypeScript, SSR/SSG/ISR, hooks, Zustand', '[S] `unit-2-*.md`, `unit-5-*.md`'],
    ['Engineering practice', 'Contract-first design, automated tests (Node 33, Laravel 8, Spring 15 methods), version control, deployment kit', '[V] test runs; [S] `docs/`, `deploy/`'],
    ['Research and communication', 'IEEE-format paper, requirements document, presentation guide, this report', '[S] `docs/submission/`, `docs/ppt/`, `docs/sdg/`'],
  ] },
  { t: 'p', text: 'The work is documented topic by topic and can serve as teaching material for later batches (`docs/SYLLABUS-MAPPING.md`, `docs/handbook/`, `docs/guide/`).' },

  // ------------------------------------------------------------------------------------------------ 7
  { t: 'h1', text: '7. Alignment Matrix' },
  { t: 'p', text: 'The matrix shows which feature supports which goal. A filled mark means the feature exists in the code; it does not mean impact has been measured.' },
  { t: 'table', caption: 'Table 10. Feature versus SDG', head: ['Feature', 'SDG 9', 'SDG 8', 'SDG 4'], widths: [52, 16, 16, 16], rows: [
    ['Public website with real machines and services', '●', '●', ''],
    ['Instant indicative estimate (one verified formula)', '●', '●', '●'],
    ['Enquiry form with drawing upload', '●', '●', ''],
    ['Order tracking (seven stages) and live status push', '●', '●', '●'],
    ['Role-based admin and rate card', '●', '●', '●'],
    ['Offline fallback, tests, shared contract', '●', '', '●'],
    ['Documentation, syllabus mapping, guide', '', '', '●'],
  ] },
  { t: 'p', text: '● the feature exists in the code and supports the goal.' },

  // ------------------------------------------------------------------------------------------------ 8
  { t: 'h1', text: '8. Expected and Achieved Outcomes' },
  { t: 'table', caption: 'Table 11. Outcomes', head: ['Outcome', 'Status', 'Note'], widths: [44, 18, 38], rows: [
    ['Working multi-service platform for the shop', 'Achieved', 'Runs locally; ports verified'],
    ['Same estimate on four implementations', 'Achieved', 'INR 2,933.83'],
    ['Automated tests passing', 'Achieved', 'Node 33/33, Laravel 8/8; Spring tests not re-run'],
    ['Documentation and teaching material', 'Achieved', 'Handbook, syllabus mapping, guide, paper'],
    ['Deployment on a public domain', 'Not achieved', 'Kit prepared, not built or deployed'],
    ['Real rate card in the estimator', 'Not achieved', 'Sample rates only'],
    ['Faster quotes or more enquiries for the shop', 'Unknown', 'No pilot, no baseline'],
  ] },

  // ------------------------------------------------------------------------------------------------ 9
  { t: 'h1', text: '9. Proposed Impact Measurement' },
  { t: 'p', text: 'There is no baseline because the platform has not been used in production. The indicators below are proposals for the first months after deployment and must be compared with figures taken before launch.' },
  { t: 'table', caption: 'Table 12. Project-level indicators [P]', head: ['SDG', 'Indicator', 'How to record it'], widths: [8, 48, 44], rows: [
    [chip(9), 'Enquiries and estimates per month, and the share with a drawing attached', 'Count rows in `enquiries`, `uploads`, `quotes`'],
    [chip(9), 'Time from enquiry to the shop\'s first reply', 'Compare `enquiries.created_at` with the first status change'],
    [chip(8), 'Staff time to prepare a first price, before and after', 'Short timed sample with the owner'],
    [chip(8), 'Orders tracked through the system and on-time dispatches', '`work_orders` due date versus dispatched event'],
    [chip(4), 'Later batches reusing the documentation', 'Count reuses or viva references'],
  ] },

  // ------------------------------------------------------------------------------------------------ 10
  { t: 'h1', text: '10. SWOT Analysis' },
  { t: 'table', caption: 'Table 13. SWOT', head: ['Strengths', 'Weaknesses'], widths: [50, 50], rows: [
    ['Working system covering the full syllabus; one verified formula; tests; offline fallback; strong documentation', 'Sample rates; duplicated services and formulas; not deployed; no pilot; known security items still open'],
  ] },
  { t: 'table', caption: '', head: ['Opportunities', 'Threats'], widths: [50, 50], rows: [
    ['Lean production version; real rates; e-mail or WhatsApp notifications; DXF parsing; reuse as teaching material', 'Wrong prices if sample rates are used; risk if launched without the security fixes; maintenance cost of many stacks; uneven digital adoption among customers'],
  ] },

  // ------------------------------------------------------------------------------------------------ 11
  { t: 'h1', text: '11. Challenges, Risks and Responsible Practice' },
  { t: 'h2', text: '11.1 Challenges met during the work' },
  { t: 'table', caption: 'Table 14. Challenges and how they were handled', head: ['Challenge', 'Handling'], widths: [42, 58], rows: [
    ['Different languages gave one-paisa differences', 'One rounding rule (round each line half-up, then add) and one reference case'],
    ['Database text garbled ("–", "·") after an import', 'Reload with utf8mb4 and record the rule'],
    ['Development drive full', 'Project moved to another drive'],
    ['Docker engine not available for testing', 'Embedded MongoDB profile; deployment kit left unbuilt and stated as such'],
    ['Dev servers kept ports busy on Windows', 'Documented the port-freeing procedure'],
  ] },
  { t: 'h2', text: '11.2 Risks to fix before launch' },
  { t: 'ul', items: [
    'Spring API has no rate limiting (login, tracking, registration, public quotes).',
    'A user\'s saved quotes are found by an unverified phone number; this should use a verified identifier.',
    'A development default for the JWT secret exists in code and must be refused in production.',
    'Development database credentials and the seeded admin must be replaced.',
  ] },
  { t: 'h2', text: '11.3 Privacy and ethics' },
  { t: 'ul', items: [
    'Personal data is limited to a name, phone number and optional e-mail in enquiries and orders.',
    'Tracking needs both order number and phone number; a wrong phone returns "not found" and the phone is shown masked.',
    'Drawings are stored under random names in a private folder and served only to staff.',
    'Prices are always shown as indicative, and sample prices are labelled so customers are not misled.',
    'No fake testimonials, client names or certifications are shown.',
  ] },

  // ------------------------------------------------------------------------------------------------ 12
  { t: 'h1', text: '12. Recommendations and Future Work' },
  { t: 'ol', items: [
    'Deploy a lean production version (website, one API, admin, database) on a domain with HTTPS and backups.',
    'Enter the owner\'s real rate card and run a short pilot to collect the baseline and the indicators in Table 12.',
    'Fix the risks in Section 11.2 before any public launch.',
    'Add e-mail or WhatsApp Business notifications for new enquiries and status changes.',
    'Parse DXF drawings to propose cut length and pierces and, later, add nesting optimisation and scrap tracking, which could open a link to SDG 12.',
    'Keep the documentation and the full-syllabus version as open learning material for later students (SDG 4).',
  ] },

  // ------------------------------------------------------------------------------------------------ 13
  { t: 'h1', text: '13. Conclusion' },
  { t: 'p', text: 'The PS Laser Web Platform supports **SDG 9** by bringing a small manufacturing workshop online with structured quoting, enquiry and tracking, and **SDG 8** through productivity and market access for that enterprise. It contributes to **SDG 4** through the skills the team built and documented. These are contributions in design and capability; the real impact will be known only after deployment and measurement against a baseline.' },
];

export const appendix = [
  { t: 'h1', text: 'Appendix A. Evidence Log' },
  { t: 'p', text: 'Checks that were actually run, with the date. Anything not listed was not run for this report.' },
  { t: 'table', caption: 'Table A1. Checks run', head: ['Date (2026)', 'Check', 'Result'], widths: [18, 56, 26], rows: [
    ['14 Oct', 'Same reference estimate on Spring, Next.js, PHP and the Servlet application', 'INR 2,933.83 on all'],
    ['14 Oct', 'Laravel login and seven admin screens', 'All returned 200'],
    ['18 Oct', 'Node.js automated tests', '33 of 33 passed'],
    ['18 Oct', 'Laravel automated tests', '8 passed (47 assertions)'],
    ['21 Oct', 'Estimate API latency, 100 requests after 20 warm-up (localhost, one client)', 'Median 18.6 ms, p95 28.7 ms'],
    ['21 Oct', 'Next.js production build', 'Compiled in 12.3 s; 22 static pages; /quote ISR 1 h'],
    ['22 Oct', 'Admin endpoints without a token (Spring, Node, Next)', '401'],
    ['22 Oct', 'Tracking with a wrong phone number', '404'],
    ['28–29 Oct', 'All services started; Next.js to Spring estimate', 'Eight ports responded; source = spring, total 2,933.83'],
  ] },
  { t: 'h1', text: 'Appendix B. Glossary' },
  { t: 'table', caption: 'Table B1. Terms', head: ['Term', 'Meaning'], widths: [24, 76], rows: [
    ['SDG', 'Sustainable Development Goal: one of 17 UN goals for 2030'],
    ['Target and indicator', 'A target is a specific aim under a goal; an indicator is the measure used to follow it'],
    ['Estimate', 'Indicative price computed by the system from the rate card'],
    ['Enquiry', 'A submitted request (table `enquiries`), optionally with a drawing'],
    ['Work order', 'A job record with seven stages and a status history'],
    ['JWT', 'A signed login token (HS256, 8 hours)'],
    ['Sample rates', 'Placeholder prices (`rates.is_sample = 1`), not the shop\'s real prices'],
  ] },
];

export const references = [
  'United Nations, "Transforming our world: the 2030 Agenda for Sustainable Development," General Assembly Resolution A/RES/70/1, Sep. 2015.',
  'United Nations Department of Economic and Social Affairs, "The 17 Goals." [Online]. Available: https://sdgs.un.org/goals',
  'United Nations, "Work of the Statistical Commission pertaining to the 2030 Agenda for Sustainable Development," General Assembly Resolution A/RES/71/313, Jul. 2017 (global indicator framework).',
  'NITI Aayog, Government of India, "SDG India Index and Dashboard." [Online]. Available: https://sdgindiaindex.niti.gov.in',
  'Project repository: `services/CONTRACT.md`, `docs/handbook/WEBSITE_USER_HANDBOOK.md`, `docs/SYLLABUS-MAPPING.md`, `docs/submission/`.',
];
