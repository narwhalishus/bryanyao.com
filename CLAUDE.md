# CLAUDE.md

Guidance for coding agents working in this repository.

## What this site is

Bryan Yao's personal website, bryanyao.com: one page about who he is, what he researches and what he has built, for people who look him up. One still ink drawing, two robot arms drawing each other in navy and orange on cream, sits above a short bio and a list of projects. It stays low-key: few words, one heading, no performance figures and nothing to play with.

Everything the visitor gets is in `site/`, as plain files. There is no build step and no dependency. Open `site/index.html` in a browser to see a change.

- The page loads nothing from other servers and tracks nobody.
- Bryan approves every word before it goes live. Facts and figures come from his LinkedIn and resume.
- This repository is public. Nothing goes into it that he has not cleared to show.

## Hosting & DNS topology

Not visible from the repo — recorded here so DNS-adjacent changes do not silently break mail.

- **Registrar / DNS host:** Squarespace. Squarespace does *not* host the site; it only manages records.
- **Web host:** GitHub Pages, under GitHub user `narwhalishus`. Apex `A` records point to GH Pages anycast IPs (`185.199.108–111.153`, matching `AAAA`); `www` CNAMEs to `narwhalishus.github.io`. Domain verification: `TXT _github-pages-challenge-narwhalishus`.
- **Email:** Google. `MX` → `smtp.google.com`. The records live at Squarespace beside the web records.
- **Other:** A Google Site Verification TXT and a Google-hosted CNAME are present but not load-bearing.

**Do not suggest migrating DNS to a different provider** without explicitly calling out that the mail records must be preserved. Losing mail is a silent, high-regret failure.

## Deployment

`.github/workflows/static.yml` publishes `site/` to GitHub Pages on every push to `main`, and on a manual run. **A push to `main` is live within a minute or two.** There is no staging, so check a change locally at computer and phone width first.
