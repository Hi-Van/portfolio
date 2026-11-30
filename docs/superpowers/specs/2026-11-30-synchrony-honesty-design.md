# Synchrony copy honesty — design

## Intent

The Synchrony row presents a nine-month internship as a full software engineering role. LinkedIn lists
it as "Software Engineer · Internship" (Sep 2022 to May 2023), and the site's own record
(`MANIFEST.txt:380`) says the row followed a résumé that dropped "Intern". That reads as inflated
experience, which costs more than the row's three bullets gain. The row should describe the internship
as one.

## Why now

The owner reviewed the site against LinkedIn and called the row "moderately overblown". Accuracy of
the experience section is the point of the section; a title that overstates seniority undermines every
other figure on the page.

## Goals

- The Synchrony row names the internship.
- The work note counts it as an internship, not a role.
- The two bullets that claim more than LinkedIn does are reworded.
- The measured values stay: 1M+ accounts, 30% less alert work.
- Tests and the written record match the corrected copy.

## Non-goals

- No redesign of the work section, no new rows, no figure changes.
- No change to any other employer's row.
- No new copy beyond the Synchrony row, the work note, and the historical record.
- No change to `DESIGN.md`: the design values are untouched.

## Constraints

- Repeatable copy lives in `content/work.ts`; the tests assert its exact strings.
- `MANIFEST.txt` is append-only. The old résumé-first reading stays; a dated correction is added.
- `PORTING.md` holds current values, so its work-row list is updated in place.
- Keep the prototype class names and the rendered structure.
- The gate is `npm run check`, plus the two affected spec files while iterating.

## Approaches considered

1. **Soften only the bullets, keep the title.** Cheapest, but the classification is the largest
   overstatement. Rejected: it leaves the main problem in place.
2. **Change the title and note, keep every bullet.** Fixes the classification but leaves "Wrote the
   alerts service" and "Set the coding standards" claiming more than the LinkedIn entry does.
   Rejected: the owner called the whole row overblown, not just the title.
3. **Change the title and note, and reword the two overreaching bullets (chosen).** Keeps the row's
   measured values and stays close to the LinkedIn wording, including the on-boarding and
   integration framing for the standards work.

## The copy

- Note: `Two roles and three internships, 2021 to now.`
- Title: `Software Engineer Intern, Account Services`
- Bullet 1: `Implemented the alerts service that processes Kafka messages and distributes notifications.`
- Bullet 2 unchanged: `Built a Java SDK that tests the alerts API from internal applications.`
- Bullet 3: `Established coding standards and simplified how new notification channels integrate during the notification system refactor.`

Dates, city, icon, and figures are unchanged.

## What is left to the builder

Nothing open. The exact strings above are the contract; tests pin them.
