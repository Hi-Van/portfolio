# Synchrony Copy Honesty Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop presenting the Synchrony internship as a full engineering role, without losing its measured figures.

**Architecture:** One content module changes its note, its third row's title, and two of that row's three item sentences. The two e2e specs that pin those strings change with it. Then the port contract's current-values list is updated and the historical record gets an append-only correction.

**Tech Stack:** Next.js App Router static export, Tailwind v4 utilities, Playwright e2e, Biome.

**Spec:** `docs/superpowers/specs/2026-11-30-synchrony-honesty-design.md`

## Global Constraints

- Exact copy is fixed by the spec: note `Two roles and three internships, 2021 to now.`; title `Software Engineer Intern, Account Services`; bullets as listed in the spec.
- Values unchanged: `1M+` / `accounts`, `30%` / `less alert work`, dates `Sep 2022 to May 2023`, city `Stamford, Connecticut`, icon `CreditCard`.
- `MANIFEST.txt` is append-only; never rewrite its existing lines. `PORTING.md` lists current values and is edited in place.
- No `DESIGN.md` change. No new components, no structural markup change.
- Keep the prototype class names (`row`, `row__title`, `row__when`, `item__metric`, `section__note`).
- The gate is `npm run check`; it must pass before the branch is finished.

## Review Focus

- **The note's count:** two roles (Atlassian, Walmart) and three internships (Synchrony, Meta, Edgewell) must match the five rows. A wrong count is the easiest regression here.
- **Exact-string drift:** the specs assert the full note text and the full five-title array; one changed title must not disturb the other four.
- **Lost figures:** the row must keep `1M+` and `30%` after the rewording.
- **Duplicated claim:** no other page section may still describe Synchrony as a role or repeat the old note.
- **Record integrity:** the MANIFEST keeps the old reading and gains a dated correction; PORTING reflects the new copy.

---

### Task 1: Correct the Synchrony row and its expectations

**Files:**
- Modify: `content/work.ts:19` (note), `content/work.ts:79` (title), `content/work.ts:82-94` (items 1 and 3)
- Test: `tests/e2e/sections.spec.ts:69-79`
- Test: `tests/e2e/accessibility.spec.ts:106-112`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: the exact strings later tasks record — note `Two roles and three internships, 2021 to now.`, title `Software Engineer Intern, Account Services`, item 1 `Implemented the alerts service that processes Kafka messages and distributes notifications.`, item 3 `Established coding standards and simplified how new notification channels integrate during the notification system refactor.`

- [ ] **Step 1: Update the failing expectations first**

In `tests/e2e/sections.spec.ts`, change the note expectation at line 69 to:

```ts
		await expect(work.locator('.section__note')).toHaveText(
			'Two roles and three internships, 2021 to now.'
		);
```

and the third title in the array at line 76 to `'Software Engineer Intern, Account Services',`.

In `tests/e2e/accessibility.spec.ts`, change the third `#work h3` expectation at line 109 to `'Software Engineer Intern, Account Services',`.

Leave the other four titles and dates untouched.

- [ ] **Step 2: Run the two specs to verify they fail**

Run: `npm run build && npx playwright test --project=chromium tests/e2e/sections.spec.ts tests/e2e/accessibility.spec.ts`

Expected: FAIL. Two assertions report the old strings, `Three roles and two internships, 2021 to now.` and `Software Engineer, Account Services`.

- [ ] **Step 3: Change the copy in `content/work.ts`**

Set `WORK_NOTE` to `'Two roles and three internships, 2021 to now.'`.

Set the Synchrony row's `title` to `'Software Engineer Intern, Account Services'`.

Set the first item's `text` to:

```ts
				text: 'Implemented the alerts service that processes Kafka messages and distributes notifications.',
```

Leave the second item exactly as it is.

Set the third item's `text` to:

```ts
				text: 'Established coding standards and simplified how new notification channels integrate during the notification system refactor.',
```

Keep every `figure` and `figureLabel` unchanged.

- [ ] **Step 4: Re-run the two specs**

Run: `npm run build && npx playwright test --project=chromium tests/e2e/sections.spec.ts tests/e2e/accessibility.spec.ts`

Expected: PASS. The rebuild is required because Step 3 changed the source after the Step 2 build, and the suite serves `out/`.

- [ ] **Step 5: Confirm no other copy repeats the claim**

Run: `grep -rn "Three roles\|Account Services" content components app tests`

Expected: the new note and the new title in `content/work.ts`, and the same strings in the two specs. No other file.

- [ ] **Step 6: Commit**

```bash
git add content/work.ts tests/e2e/sections.spec.ts tests/e2e/accessibility.spec.ts
git commit -m "copy: present the Synchrony role as the internship it was"
```

---

### Task 2: Record the correction

**Files:**
- Modify: `PORTING.md:56-59`
- Modify: `MANIFEST.txt` (append only)

**Interfaces:**
- Consumes: Task 1's exact strings.
- Produces: the written record; no code depends on it.

- [ ] **Step 1: Update the port contract's current values**

In `PORTING.md`, replace `Software Engineer Account Services at Synchrony (Sep 2022 to May 2023)` with `Software Engineer Intern Account Services at Synchrony (Sep 2022 to May 2023)`.

Replace the sentence `Three of the five carry figures; two carry none.` with `All five rows carry at least one figure.` (every row currently does).

- [ ] **Step 2: Append the dated correction to `MANIFEST.txt`**

Append at the end of the file, after the existing final paragraph, leaving every existing line untouched:

```text
Copy correction, 2026-11-30
  Synchrony is a nine-month internship (Sep 2022 to May 2023), per the LinkedIn entry, not a full
  Software Engineer role. The résumé-first reading recorded above is superseded. The row now reads
  Software Engineer Intern, Account Services, and the work note counts two roles and three
  internships. The alerts bullet says the service was implemented rather than written, and the
  standards bullet scopes the standards to the notification system refactor and keeps LinkedIn's
  new-channel integration framing instead of claiming org-wide standards. The 1,000,000+ accounts
  and 30% figures are unchanged.
```

- [ ] **Step 3: Run the full gate**

Run: `npm run check`

Expected: `check: passed`, including 95 Chromium tests.

- [ ] **Step 4: Commit**

```bash
git add PORTING.md MANIFEST.txt
git commit -m "docs: record the Synchrony internship correction"
```
