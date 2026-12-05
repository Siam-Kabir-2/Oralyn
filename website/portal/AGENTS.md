# Oralyn website

- Update [the project development log](../../docs/DEVELOPMENT_LOG.md) for each change. Include the date, the affected areas, decisions that affect future work, and verification results.
- Use the Next.js App Router for site routes. Give each public page its own metadata and preserve bookmarked workspace URLs and payment return links when changing routing.
- Keep workspace authorization in FastAPI. Preserve Clerk authentication, role checks, and the Admin authenticator when changing the web interface.
- Follow the [portal setup](README.md) for Windows temporary files and npm caches. Run `npm test` and `npm run build` before handing off a website change.
