# PS Laser Web Platform

Web platform for **PS Laser**, a sheet-metal and CNC laser-cutting job shop (Velu, Bhor, Pune), built as the CS3111 *Web Technologies* project (Group K4) at Vishwakarma Institute of Technology, Pune.

Live website: https://pslaser.online

| Application | Folder | Port |
|---|---|---|
| Website with instant estimate (Next.js, TypeScript) | `src/` | 3001 |
| PHP estimator and enquiry form | `services/php-estimator` | 8000 |
| Spring Boot API: estimate, quotes, catalogue, JWT login | `services/spring-api` | 8081 |
| Node.js API: enquiries and drawing upload | `services/node-api` | 4000 |

Data stores: MySQL/MariaDB database `pslaser` and a MongoDB activity log. Estimator rates are **sample data**.

## Documentation

- [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md): features, concepts, tech stack, how to run, demo script, team contributions
- [docs/PPT_CONTENT.md](docs/PPT_CONTENT.md): 20-slide presentation content, with images in [docs/ppt-assets/](docs/ppt-assets/)
- [services/CONTRACT.md](services/CONTRACT.md): shared schema, JWT, price formula, API shapes

## Team

Vishal Sharma · Gaurav Shende · Rivan Shetty · Gandharv Shinde

## License

MIT (see `LICENSE`).
