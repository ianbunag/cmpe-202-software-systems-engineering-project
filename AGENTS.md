# AGENTS.md

## Project Architecture & Technical Directives

- Check `backend/package.json` and `frontend/package.json` to determine the tools and libraries used for this project.
- React Router: Follow the **declarative mode** of React Router (e.g., `<BrowserRouter>`, `<Routes>`, `<Route>`, `<Outlet />`), nesting route structures and using layout wrappers. Do not use data router APIs (`createBrowserRouter`) unless explicitly instructed.
- Prefer a functional component approach using pure functions, immutability, and stateless presentation where possible.
