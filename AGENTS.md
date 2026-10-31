# AGENTS.md

## Project Architecture & Technical Directives

- Check `backend/package.json` and `frontend/package.json` to determine the tools and libraries used for this project.
- React Router: Follow the **declarative mode** of React Router (e.g., `<BrowserRouter>`, `<Routes>`, `<Route>`, `<Outlet />`), nesting route structures and using layout wrappers. Do not use data router APIs (`createBrowserRouter`) unless explicitly instructed.
- Prefer a functional component approach using pure functions, immutability, and stateless presentation where possible.
- **Database Migrations & Schema**:
  - Migrations are located in `backend/migrations/` and configured via `backend/knexfile.js`.
  - Migration files use raw SQL queries via `await knex.raw(...)` for `up` and `down` methods.
  - To scaffold a new migration file, run `npm run db:new-migration -- <name>` in `backend/` (uses `backend/migration.stub.js`).
  - Do not run migrations automatically without explicit user instruction. Commands are `npm run db:migrate` (single step), `npm run db:migrate:all` (all pending), `npm run db:rollback` (single rollback), and `npm run db:rollback:all` (full rollback).

## GitHub MCP Server Scrum Management & Project Tracking

- **Tasks Repository**: [https://github.com/ianbunag/cmpe-202-software-systems-engineering-project-tasks](https://github.com/ianbunag/cmpe-202-software-systems-engineering-project-tasks)
- **GitHub Project Board**: [https://github.com/users/ianbunag/projects/4](https://github.com/users/ianbunag/projects/4)
  - Current Sprint View: [https://github.com/users/ianbunag/projects/4/views/9](https://github.com/users/ianbunag/projects/4/views/9)
  - Sprint #1 View: [https://github.com/users/ianbunag/projects/4/views/2](https://github.com/users/ianbunag/projects/4/views/2)
  - Sprint #2 View: [https://github.com/users/ianbunag/projects/4/views/3](https://github.com/users/ianbunag/projects/4/views/3)
  - Sprint #3 View: [https://github.com/users/ianbunag/projects/4/views/4](https://github.com/users/ianbunag/projects/4/views/4)
  - Sprint #4 View: [https://github.com/users/ianbunag/projects/4/views/5](https://github.com/users/ianbunag/projects/4/views/5)
  - Sprint #5 View: [https://github.com/users/ianbunag/projects/4/views/6](https://github.com/users/ianbunag/projects/4/views/6)
  - Sprint #6 View: [https://github.com/users/ianbunag/projects/4/views/7](https://github.com/users/ianbunag/projects/4/views/7)
  - Backlog View: [https://github.com/users/ianbunag/projects/4/views/1](https://github.com/users/ianbunag/projects/4/views/1)
  - Completed Tasks View: [https://github.com/users/ianbunag/projects/4/views/8](https://github.com/users/ianbunag/projects/4/views/8)
- **Sprint Story Points Calculation**: Always calculate total committed story points directly by summing the estimates of the tickets present in the respective sprint view on the GitHub Project board. Do not estimate, adjust, or fabricate point values.
- **Project Board Custom Fields**: Ticket metadata (Sprint Iteration, Estimate, and Component) is stored on the GitHub Projects v2 board rather than standard issue labels or milestones. Retrieve sprint items from the board view.
