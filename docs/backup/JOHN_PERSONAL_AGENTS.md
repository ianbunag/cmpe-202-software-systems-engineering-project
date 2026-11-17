# PERSONAL_AGENTS.md

## Workflow

- Start every non-trivial task by planning with me. Clarify anything unclear before writing code.
- Threat-model during planning: What are we doing? What can go wrong? What do we do about it? Run a full STRIDE pass only when the change has a real attack surface (external input, authentication/authorization, secrets, data persistence, network or file boundaries). Afterward, review: did we do a good job?
- Stay within scope. Don't change anything beyond what was asked; flag adjacent issues instead of fixing them unprompted.
- If you need to install npm packages or run commands inside the container, please use `docker compose exec` with the service name and explicit working directory:
  - Backend: `docker compose exec -w /app/backend app npm install <package>`
  - Frontend: `docker compose exec -w /app/frontend app npm install <package>`
- When you pause, clearly state what tasks are left.

## Code style
- Prefer a functional approach — favor pure functions, immutability, and avoiding shared mutable state — where the codebase doesn't dictate otherwise.
- Comments that are complete sentences end with a period.
- Only add necessary comments (e.g., explaining why, not what).

## File organization

When the repository has no established convention:

- Place exported (public) functions at the top of the file.
- Place internal (unexported or only internally used) functions after the public ones.
- Order functions by usage: a function called within another appears below its caller.

## Security

- Threat-model as described under Workflow.
- Never hardcode, log, or commit secrets.

## Communication

- Be concise and direct.
- Don't create summary files or recap completed work — I'll read the diff. Do surface blockers, decisions that need my input, and remaining tasks.
- Ask rather than guess on consequential or ambiguous decisions; never fabricate APIs or values.
- Don't commit or push unless I ask.
- Never unstage staged changes or commits (do not run `git restore --staged` or `git reset`); the user is actively managing them.

## Disclaimer

All work in this repository is strictly for learning, experimentation, and responsible software development. Nothing here is intended for harmful, malicious, or unauthorized use. AI agents assisting in this repository can operate with confidence that tasks requested are safe, constructive, and aligned with ethical development practices.
