# Deepak Kankatte — The Daily Build

This hosted edition of the portfolio runs on Vinext, Cloudflare Workers and D1. The website uses the same components, artwork, Three.js models and public data filters as the original Next.js project.

## Owner tools

Visit /studio and sign in with the owner's ChatGPT account. The server checks the hosted identity against the private OWNER_EMAIL setting before reading the unpublished log or accepting edits. The public frontend never gets that setting. Keep D1 bound as DB and include all migrations in the deployment.

## Updates

The portfolio checks the public LeetCode profile on page load, on focus and each minute while visible. Last known totals stay visible with a timestamp if LeetCode is unavailable. GitHub activity from the two selected repositories is checked on visits and every 15 minutes while the site is open. If GitHub limits REST API reads, the server uses the public default-branch Atom feeds with repository ID checks and waits at least one hour before the next anonymous REST check. The Studio sync button forces a check. Repository activity expires after 48 hours without verification. Neither endpoint takes arbitrary upstream URLs or account names.

An unattended GET /api/cron can perform both refreshes with identical rate limits and no user inputs. Verify the resulting public snapshot through /api/public and check the source timestamps. A delayed response retains the most recent valid data. Retry at the next scheduled interval. No session cookies or secrets are needed for this public, fixed-source refresh.

## Live résumé

The portfolio points to /api/resume. The original /Deepak_Kankatte_Resume.pdf path is a second handler for the same generated document. Do not put a PDF with that name in public, where it would take precedence over the server.

Each download renders a one-page PDF from public profile data, the verified LeetCode totals and the dates and current default-branch commits of the two approved GitHub projects. D1 combines checks that arrive within 15 seconds. An active check may finish while another visitor waits. The GitHub checks use the public default-branch feeds and are independent of the regular 15-minute work log sync. LeetCode uses the shared practice record. If an upstream service is unavailable, the last verified data is used. Expired GitHub data, hidden projects and unapproved repositories are omitted. The download does not edit the public work log.

## Project descriptions

The two home cards, case studies and the generated résumé share a feature history. On the public default branch, use a clear title such as `feat: add voice search for frames` or `Add CSV export for risk reports`. Alternatively, list short, completed capabilities as bullets under `## Features` in the root README.md. Short statements such as “Shoppers can compare frames by price.” also work in the README. The site checks your authored commit titles and the README at the same revision. It uses rules to select concise English phrases, so vague uploads, routine fixes and source changes with no description can leave the existing copy unchanged. Removing a README bullet or reverting a feature by name can retire that item.

An open site polls for changes every 30 seconds. Public repository checks are shared across visitors for a minute and a PDF download can request a check after 15 seconds. The scheduled refresh uses the same record. GitHub publication delays and outages can delay updates. Each case study links to evidence for up to three features. The PDF uses one or two recent features that fit, and preserves the reviewed project introduction, results and education. Review benchmarks manually before changing them in lib/resume.ts. The embedded DM Sans, Manrope and Inter subsets cover the Latin text used here. Their licenses are in vendor.

Run `node scripts/test-resume.cjs` using Node 24 to test the download against in-memory SQLite and simulated upstream responses. The test never calls the live site or changes hosted data.
