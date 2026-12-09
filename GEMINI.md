---
description: Prevent automatic startup of development or production servers unless explicitly requested by the user.
---

# Workspace Execution Rules

- **NEVER start or restart any server automatically** (including `npm run dev`, `next dev`, `next start`, `npm start`, or background server daemons) unless the user explicitly asks to start the server in their current request.
- After code edits, Prisma commands (`prisma db push`, `prisma generate`), or type checks (`npx tsc --noEmit`), stop there and report the results without launching `npm run dev`.
