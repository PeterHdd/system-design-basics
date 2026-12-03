---
version: 1
slug: "web-src-app-page-tsx"
primary_target: "web/src/app/page.tsx"
related_targets: ["web/src/app/chapters","web/src/app/exam","web/src/app/progress","web/src/app/login"]
---

# Surface: whole site (home is the lead surface)

Scope: home (Persuade), chapter pages (Read), exam, progress, login. Audience: devs learning from zero and devs prepping for interviews, one path. First view must show the whole path.

## Direction contract

THESIS: A modern dark-first developer learning site, styled after trentorch.com at the user's request (2026-12-03). Replaces the earlier XP-desktop world entirely.

OWN-WORLD: Near-black #0a0a0a canvas (warm paper #faf9f6 in light theme, toggle in the nav, defaults to the OS setting); hairline #262626 borders; one deep red accent (#b3201f fills, #f06a64 text on dark, #a01e1e on light). Space Grotesk headings, Inter body, Geist Mono for code, numbers, nav labels and card titles. Simulators, quizzes and previews sit in chrome cards with three window dots and a mono path name. Faint dot grid behind the hero only.

STORY: Hero states the promise and shows the whole path in a chrome card, with an "up next" pill. Three numbered part sections (the parts are a real sequence) each pair a chapter list with a live simulator. A closing band points to the exam and certificate.

FIRST VIEWPORT: Sticky top nav (brand, Chapters/Exam/Progress/Glossary/Review, search with Cmd+K, score pill, theme toggle, sign in). Hero: brand, tagline, lede, Continue + Browse buttons, three stat boxes; right: the path card.

FORM: No eyebrows above headings, no boot screen, no click sounds. One authored motion moment: the hero card rises in on load.
