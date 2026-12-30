# Deepak Kankatte Portfolio

This is the source for the portfolio published on 24 December 2026, version 10. The ZIP adds a local database setup and test commands for VS Code. Editing this copy only affects your computer.

[Open the deployed website](https://deepak-kankatte.lenskart-vis-3085.chatgpt.site/) · [Get the live résumé](https://deepak-kankatte.lenskart-vis-3085.chatgpt.site/api/resume)

## Run in VS Code

1. Install [Node.js 24](https://nodejs.org/en/download) and [VS Code](https://code.visualstudio.com/). Restart VS Code if it was already open.
2. Extract the ZIP. On Windows, use a short folder such as `C:\Projects`.
3. In VS Code, choose **File → Open Folder** and select the extracted folder containing `package.json`.
4. Choose **Terminal → New Terminal**. Run each command on its own line.

```sh
npm ci
npm run dev
```

5. Wait for the local URL in the terminal. Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) or use the address it prints. Leave the terminal open. Press **Ctrl+C** to stop the server.
6. Next time, run only `npm run dev`. Run `npm ci` again if the dependencies change.

The first install downloads packages. No API keys, cloud login or paid account are needed to view the portfolio locally. On Windows, if PowerShell blocks npm.ps1, choose **Command Prompt** in the terminal dropdown or run `npm.cmd ci` and `npm.cmd run dev`. No change to your execution policy is needed.

## Check the local app

- Open **Projects**, choose either 3D case study and try the demo. Check **Practice** and click **Download Resume**.
- The local database is initialized automatically before `dev` or `start`. It lives under `.wrangler/state` and starts with public sample data from the portfolio. Starting again keeps your local state.
- `npm run db:init` reapplies any pending local migrations. A fresh setup should apply two migrations. Later runs should report none pending.
- `npm test` uses in-memory data to check the PDF, project updates, counters and error handling. Outage messages during this test are deliberate.
- `npm run typecheck` checks TypeScript. `npm run build` produces a production bundle. To test that bundle, stop the dev server, run `npm start` and open the address it prints.

## Where to make changes

| What you want to edit | Start here |
| --- | --- |
| Name, links, interests | `lib/profile.ts` |
| Home page and navigation | `components/portfolio.tsx` and `app/globals.css` |
| Project selection and case studies | `lib/showcase.ts` and `components/projects.tsx` |
| Education and visual timeline | `components/journey.tsx` |
| Models, images and animation code | `public/`, `components/model.tsx` and `components/sculpture.tsx` |
| PDF wording and formatting | `lib/resume.ts` |
| GitHub and LeetCode refresh logic | `lib/revisions.ts`, `lib/features.ts` and `lib/store.ts` |
| Search appearance and verification | `lib/seo.ts`, `app/page.tsx`, `app/robots.ts` and `app/sitemap.ts` |

## Local and hosted features

GitHub and LeetCode refreshes use the internet. When unavailable, the app may show the last public counts and omit expired repository details from the PDF. See [README.md](README.md) for the update rules.

This export includes the portfolio frontend, backend, 3D assets, PDF generator, database migrations and automated tests. The two linked GitHub projects remain separate repositories. The ZIP excludes credentials, the production database, private notes, the hosting project ID and installed dependencies.

The hosted **Studio** relies on the hosting service to authenticate the owner. It stays locked locally. A new deployment would need its own trusted authentication gateway, D1 binding named `DB`, migrations and scheduler. Do not enable owner access on an untrusted host by setting an email alone. The live site's daily schedule and Search Console account stay with the published site.

The canonical URLs, project links in the PDF and public Google verification tag belong to your current portfolio. Keep that tag on the existing site. If publishing a different site, update the origin in `lib/seo.ts` and `lib/resume.ts` and use its own Search Console verification.
