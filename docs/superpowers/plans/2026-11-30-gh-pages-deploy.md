# GitHub Pages deployment on master implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `master` the port's production branch and publish `out/` to `gh-pages` on every push to it, after the existing check job passes.

**Architecture:** The check workflow gains `master` as a push trigger and a `deploy` job that downloads the `out/` artifact from the check job and force-pushes it to `gh-pages`. A one-time `ours` merge makes master's tree the port while keeping both histories.

**Tech Stack:** GitHub Actions, Next.js static export, git, GitHub Pages branch source, Bash.

**Spec:** The 2026-11-30 request and the decisions recorded in this plan. The repository contract is `AGENTS.md` and `README.md`.

## Global constraints

- `master` is production after the cutover. The pre-cutover app is at tag `archive/master-web-app`. The pre-cutover `gh-pages` build is at tag `archive/gh-pages-2024`.
- The deploy runs only after the full `check` job succeeds, including Chromium, Firefox, and WebKit.
- Publish `out/` to the root of `gh-pages`, with `CNAME` set to `vansiriso.uk` and a `.nojekyll` file.
- Use only official `actions/*` actions. No third-party deploy action.
- Keep Node 22, `npm ci`, the existing gate, and the current design values unchanged.
- The site keeps zero external requests at runtime.

## Review focus

1. A moved master or new branch protection rejects the cutover push. Expected: the dry run aborts and no history is lost.
2. The token cannot write to `gh-pages`. Expected: the deploy job fails before the push, and the branch stays at `121bf3c`.
3. `public/CNAME` is missing or `.nojekyll` is not added. Expected: the custom domain drops or `_next` assets return 404.
4. The check job fails, including WebKit. Expected: no artifact upload and no deploy.
5. Two master pushes overlap. Expected: the `pages` concurrency group queues the second deploy instead of cancelling the first.
6. The build emits absolute `/_next` paths. Expected: they resolve at `https://vansiriso.uk/`, not at `https://hi-van.github.io/portfolio/`.

---

## Task 1: Add the publish job

**Files:**
- Modify: `.github/workflows/check.yml`
- Create: `public/CNAME`

**Interfaces:**
- Consumes: the existing `check` job and its `out/` build.
- Produces: artifact `site`, job `deploy`, and `out/CNAME` with `vansiriso.uk`.

- [ ] **Step 1: Add `master` to the push trigger**

Replace the `on` block with:

```yaml
on:
  push:
    branches: [develop, master]
  pull_request:
```

- [ ] **Step 2: Upload the export after the browser run**

Add this step to the end of the `check` job:

```yaml
      - name: Upload the export
        if: github.event_name == 'push' && github.ref == 'refs/heads/master'
        uses: actions/upload-artifact@v4
        with:
          name: site
          path: out
          if-no-files-found: error
          retention-days: 1
```

- [ ] **Step 3: Add the deploy job**

Add this job after the `check` job:

```yaml
  deploy:
    needs: check
    if: github.event_name == 'push' && github.ref == 'refs/heads/master'
    runs-on: ubuntu-latest
    permissions:
      contents: write
    concurrency:
      group: pages
      cancel-in-progress: false
    timeout-minutes: 10
    steps:
      - name: Download the export
        uses: actions/download-artifact@v4
        with:
          name: site
          path: out

      - name: Publish to gh-pages
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: |
          set -euo pipefail
          touch out/.nojekyll
          cd out
          git init --quiet
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add --all
          git commit --quiet --allow-empty -m "Deploy ${GITHUB_SHA}"
          git push --force "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" HEAD:gh-pages
```

- [ ] **Step 4: Create `public/CNAME`**

Write one line:

```text
vansiriso.uk
```

- [ ] **Step 5: Build and check the domain file**

```sh
npm run build
cat out/CNAME
```

Expected: `vansiriso.uk`.

- [ ] **Step 6: Run the publish commands against a temporary remote**

```sh
tmp=$(mktemp -d)
git init --bare --quiet "$tmp/pages.git"
cp -R out "$tmp/site"
cd "$tmp/site"
touch .nojekyll
git init --quiet
git config user.name "test"
git config user.email "test@example.com"
git add --all
git commit --quiet --allow-empty -m "Deploy test"
git push --force "$tmp/pages.git" HEAD:gh-pages
git --git-dir="$tmp/pages.git" ls-tree --name-only gh-pages | sort
rm -rf "$tmp"
```

Expected: the listing includes `.nojekyll`, `CNAME`, `_next`, and `index.html`.

- [ ] **Step 7: Run the gate**

```sh
npm run check
```

Expected: the run ends with `check: passed`.

- [ ] **Step 8: Parse the workflow file**

```sh
ruby -ryaml -e 'YAML.load_file(".github/workflows/check.yml")'
```

Expected: no output and exit 0. Ruby reads the YAML 1.1 `on` key as `true`, so this checks syntax only. The first run on `master` is the full validation. Then read the `deploy` job and confirm `concurrency.group` is `pages` and `cancel-in-progress` is `false`.

- [ ] **Step 9: Commit**

```sh
git add .github/workflows/check.yml public/CNAME
git commit -m "ci: publish the static export to gh-pages from master"
```

---

## Task 2: Document the production branch

**Files:**
- Modify: `AGENTS.md`
- Modify: `README.md`
- Modify: `PORTING.md`

**Interfaces:**
- Consumes: the branch model and deploy path from Task 1.
- Produces: docs that match the cutover.

- [ ] **Step 1: Update the AGENTS.md opening**

Replace:

```text
runtime. This checkout is on `develop`; `master` is a different application with unrelated history.
```

with:

```text
runtime. `develop` is the integration branch; `master` is production and publishes `out/` to the
`gh-pages` branch on every push.
```

- [ ] **Step 2: Replace the unrelated-branches trap**

Replace the paragraph that starts `**\`develop\` and \`master\` are unrelated.**` with:

```text
**`master` is production.** The 2026-11-30 cutover merged `develop` into `master` with the `ours`
strategy, so the two branches share a history and the same tree. A push to `master` runs the check
job, then the deploy job, which publishes `out/` to `gh-pages` for `vansiriso.uk`. The pre-cutover
`web/` app is at tag `archive/master-web-app`; it is not in the current tree.
```

- [ ] **Step 3: Add the deployment row**

Add this row to the "Where to change what" table:

```text
| deployment and the custom domain | `.github/workflows/check.yml`, `public/CNAME` |
```

- [ ] **Step 4: Add the cutover to State**

Append to the State section:

```text
On 2026-11-30, `master` became the port's production branch. The pre-cutover `web/` app is at tag
`archive/master-web-app`, and the 2024 `gh-pages` build is at tag `archive/gh-pages-2024`. A push to
`master` runs the check job and then publishes `out/` to `gh-pages` for `vansiriso.uk`.
```

- [ ] **Step 5: Update the README deployment section**

Replace the "Static deployment" section with:

```text
## Static deployment

`out/` is the artifact. `trailingSlash: true` is set in `next.config.ts`, so the entry document is
`out/index.html` and the page is served at `/`. `out/`, `.next/`, `node_modules/`, and the test
reports are gitignored; commit source, not the export.

`master` is production. A push to `master` runs the check job and then the deploy job in
`.github/workflows/check.yml`. The deploy job downloads the `out/` artifact from the check job, adds
`.nojekyll`, and force-pushes it to the root of the `gh-pages` branch. `public/CNAME` carries
`vansiriso.uk`, so the custom domain survives each deploy. Pages serves the branch at
`https://vansiriso.uk/`.

Because the clock reading and the year are baked in, the deployed copy does not roll over on its own.
Re-run the check workflow on `master` to rebuild and publish a fresh reading. The pre-cutover
`gh-pages` build is at tag `archive/gh-pages-2024`.

The build assumes the origin root. A deployment under a subpath (for example
`https://example.com/portfolio/`) is not configured by default: set `basePath` and `assetPrefix` in
`next.config.ts`, rebuild, and confirm the emitted font URLs follow the prefix. `next/font` emits its
files under `_next/static/media`, so those URLs must resolve beneath the same prefix. The Playwright
suite and the request assertions assume the root deployment.
```

- [ ] **Step 6: Update the README provenance and CI sections**

Replace:

```text
Work lives on `develop`. `master` is a different, unrelated application with its own history; do not
merge the branches or commit port work to `master`.
```

with:

```text
Work lands on `develop`. `master` is production: a push to it runs the gate and publishes the site.
The pre-cutover `web/` application is at tag `archive/master-web-app`.
```

Then replace the CI paragraph with:

```text
`.github/workflows/check.yml` runs on pushes to `develop` and `master`, and on pull requests: Node 22,
`npm ci`, Playwright Chromium, Firefox, and WebKit with system dependencies, `npm run lint:design`
with the local pinned binary, `npm run check` (which runs the Chromium suite), then
`npx playwright test --project=firefox --project=webkit`. The job needs network access for `npm ci`,
`npx playwright install`, and the build-time font download.

On a push to `master`, the check job uploads `out/` as the `site` artifact, and the deploy job
publishes it to `gh-pages`. The deploy job requests `contents: write`, uses the job's
`GITHUB_TOKEN`, and runs in a `pages` concurrency group that queues rather than cancels. A failed
check leaves `gh-pages` untouched.
```

- [ ] **Step 7: Update PORTING.md**

Replace:

```text
The port lives in this repository at the root, on the `develop` branch. The sections above remain the
contract; this section records where the framework rebuild had a choice to make and what it chose.
```

with:

```text
The port lives in this repository at the root. `develop` is the integration branch and `master` is
production. The sections above remain the contract; this section records where the framework rebuild
had a choice to make and what it chose.
```

- [ ] **Step 8: Check the docs**

```sh
git diff --check
npm run lint
```

Expected: no whitespace errors and a clean Biome run.

- [ ] **Step 9: Commit**

```sh
git add AGENTS.md README.md PORTING.md
git commit -m "docs: record master as the production branch"
```

---

## Task 3: Cut master over to the port

**Files:** none. This task changes refs on the remote.

**Interfaces:**
- Consumes: the Task 1 and Task 2 commits on `develop`, `origin/master` at `e177cc5`, `origin/gh-pages` at `121bf3c`.
- Produces: `master` at a merge commit whose tree is `develop`, tags `archive/master-web-app` and `archive/gh-pages-2024`, and a workflow run on `master`.

- [ ] **Step 1: Preflight**

Run:

```sh
git status --short
git fetch origin
gh api repos/Hi-Van/portfolio/branches/master/protection || true
gh api repos/Hi-Van/portfolio/branches/gh-pages/protection || true
gh api repos/Hi-Van/portfolio/pages
gh api repos/Hi-Van/portfolio/actions/permissions/workflow
```

Expected, verified on 2026-11-30:

- `git status --short` prints nothing.
- Both protection calls return 404 with `"Branch not protected"`.
- Pages returns `"build_type":"legacy"`, `"source":{"branch":"gh-pages","path":"/"}`, `"cname":"vansiriso.uk"`, and `"https_enforced":true`.
- Workflow permissions return `"default_workflow_permissions":"write"`.

Stop if any value differs. A protected master needs a pull request instead of the direct push in Step 6.

- [ ] **Step 2: Push develop and wait for its check**

```sh
git push origin develop
run_id=$(gh run list --workflow=check.yml --branch=develop --limit 1 --json databaseId --jq '.[0].databaseId')
gh run watch "$run_id" --exit-status
```

Expected: the check job succeeds. Do not cut over while `develop` is red.

- [ ] **Step 3: Tag the old tips**

```sh
git tag -a archive/master-web-app origin/master -m "The web/ app on master before the static port replaced it"
git tag -a archive/gh-pages-2024 origin/gh-pages -m "The 2024 gh-pages build before the port deploy"
git push origin archive/master-web-app archive/gh-pages-2024
```

Expected: both tags exist on `origin`.

- [ ] **Step 4: Build the cutover commit**

```sh
git switch develop
git switch -c cutover/master
git merge --allow-unrelated-histories -s ours origin/master -m "Replace master with the static port"
```

The merge commit's first parent is `develop` and its second parent is `origin/master`. Its tree is `develop`'s tree. Verify:

```sh
test "$(git rev-parse cutover/master^{tree})" = "$(git rev-parse develop^{tree})" && echo "tree matches develop"
git log -1 --format='%P' cutover/master
```

Expected: `tree matches develop`, then two parent SHAs.

- [ ] **Step 5: Dry-run the push**

```sh
git push --dry-run origin cutover/master:master
```

Expected: a fast-forward from `e177cc5` to the cutover commit, with no rejection.

- [ ] **Step 6: Push the cutover**

```sh
git push origin cutover/master:master
```

Expected: `origin/master` moves to the cutover commit, and the check workflow starts on `master`.

- [ ] **Step 7: Update local master**

```sh
git switch master
git merge --ff-only origin/master
git branch -d cutover/master
```

Expected: the working tree is the port. `app/page.tsx` exists and `web/` does not.

- [ ] **Step 8: Confirm the tree**

```sh
git diff --quiet develop master && echo "tree matches develop"
test -f app/page.tsx && test ! -e web && echo "port tree"
```

Expected: both lines print.

---

## Task 4: Verify the first deployment

**Files:** none.

- [ ] **Step 1: Watch the master run**

```sh
run_id=$(gh run list --workflow=check.yml --branch=master --limit 1 --json databaseId --jq '.[0].databaseId')
gh run watch "$run_id" --exit-status
```

Expected: the `check` job and the `deploy` job both succeed.

- [ ] **Step 2: Inspect gh-pages**

```sh
git fetch origin gh-pages
git show origin/gh-pages:CNAME
git ls-tree --name-only origin/gh-pages | sort
git log -1 --format=%s origin/gh-pages
```

Expected:

- `CNAME` prints `vansiriso.uk`.
- The listing includes `.nojekyll`, `CNAME`, `_next`, and `index.html`.
- The commit subject is `Deploy <master-sha>`.

- [ ] **Step 3: Check the live document**

```sh
curl -fsSI https://vansiriso.uk/
curl -fsS https://vansiriso.uk/ | grep -F '<title>Van Sirisouk, software engineer</title>'
```

Expected: HTTP 200, and the new title.

- [ ] **Step 4: Check an asset**

```sh
asset=$(curl -fsS https://vansiriso.uk/ | grep -o '/_next/static/[^"]*' | head -1)
curl -fsSI "https://vansiriso.uk$asset"
```

Expected: HTTP 200. This proves `_next` is served despite the leading `_`.

- [ ] **Step 5: Confirm the old build is gone**

```sh
curl -fsS https://vansiriso.uk/ | grep -q 'db2ba21855ddc24c' && echo "old build still live" || echo "old build gone"
curl -s -o /dev/null -w '%{http_code}\n' https://vansiriso.uk/about.html
```

Expected: `old build gone`, then `404`. The port has one route and no `about.html`.

- [ ] **Step 6: Use the failure table if a step fails**

| symptom | cause | fix |
| --- | --- | --- |
| deploy job fails at `git push` with 403 | the token cannot write | Set Settings > Actions > General > Workflow permissions to read and write, then re-run the job. |
| Pages serves the 2024 site | Pages source is not `gh-pages` | Set Settings > Pages > Source to Deploy from a branch, `gh-pages`, `/ (root)`. |
| `vansiriso.uk` shows a certificate warning | the CNAME is missing from the branch | Check `public/CNAME`, rebuild, and re-run the workflow. |
| `_next` assets return 404 | `.nojekyll` is missing | Check the deploy log's `touch out/.nojekyll` step, then re-run. |
| the cutover push is rejected | branch protection was added | Open a pull request from `cutover/master` to `master` and merge it. |
| the check job fails | the site is broken | Fix `develop`, push, and cut over again. `gh-pages` is untouched. |

---

## Rollback

- Restore the old master tree: `git push --force origin archive/master-web-app:master`.
- Restore the 2024 site: `git push --force origin archive/gh-pages-2024:gh-pages`.
- Re-run the check workflow on an older `master` commit to republish that build.

## Cost tier

T2. Five product files change (workflow, CNAME, three docs), under 200 changed lines, and the site's logic does not change. The plan file is process, not product. One review at the end.
