# Windows signing — SmartScreen "Unknown publisher" plan

Goal: install without the SmartScreen "Unknown publisher" warning, at $0.
Route: **SignPath Foundation** free open-source code signing (same route
prepared for LLMPool). Publisher will read **SignPath Foundation**, not
Doivo AI — that is how the free program works. Signing removes
"Unknown publisher"; SmartScreen reputation then builds with clean downloads
of the signed file, so early signed releases may still show a milder prompt
until reputation accrues. Keep the same certificate/product name across
releases so reputation carries over.

## Prepared in this repo (no payment needed)
- `LICENSE` — MIT (OSI-approved; SignPath requires every shipped component
  OSI-licensed, no dual licensing, no proprietary parts). **Owner must
  confirm MIT open-source before the repo goes public** — this is the one
  product decision signing depends on.
- `CODE_SIGNING_POLICY.md` — required policy with the exact attribution line,
  roles (authors/reviewers/approvers), manual approval per release.
- README "Code signing policy" section + install guide (SmartScreen steps,
  checksum verification).
- Exe/installer metadata: `tauri.conf.json` bundle publisher/copyright/
  homepage/license + `Cargo.toml` description/license/repository, so the
  Windows version resource shows ProductName "Doivo Desktop", CompanyName,
  FileVersion = release version. Consistent metadata helps reputation.
- `.github/workflows/windows-release.yml` — GitHub-hosted build → upload
  unsigned artifact → SignPath submit (only when `SIGNPATH_ENABLED=true`
  repo variable is set) → verify Authenticode → Tauri updater re-sign of the
  final signed installer → `latest.json` + SHA-256 → GitHub Release.
  Order matters: signing the installer after `tauri build` changes the file,
  so the updater `.sig` is generated **after** SignPath signing, in CI.
- NSIS per-user install (no admin/UAC prompt) — already configured; fewer
  scary prompts = fewer drop-offs.

## Owner steps (cannot be done for you, all free)
1. Confirm MIT open-source + create public repo
   `visualfizzagency/doivo-desktop`, push, cut a first (unsigned) release —
   SignPath requires the project already released in the form to be signed.
2. Enable **MFA/2FA on GitHub** (already required before 27 Jan 2027) and on
   SignPath for every team member.
3. Apply at signpath.org (Open Source program) — answers in
   `SIGNPATH-APPLICATION.md`. Acceptance is discretionary and includes a
   reputation review; a brand-new project may need stars/downloads first.
   Apply anyway; re-apply after traction if rejected. (LLMPool, with 400+
   downloads, is the stronger first application — one approval also proves
   the route for this app.)
4. On approval: install the SignPath GitHub App on the repo, create the
   project + artifact configuration (deep-sign the app exe inside the NSIS
   installer if the configuration allows), create a least-privilege CI
   submitter API token.
5. Add repo secrets `SIGNPATH_API_TOKEN`, `SIGNPATH_ORGANIZATION_ID`,
   `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_SIGNING_POLICY_SLUG` and variable
   `SIGNPATH_ENABLED=true`. Never commit tokens.
6. Generate the Tauri updater keypair (`npm run tauri signer generate`),
   put the public key in `tauri.conf.json`, private key + password in repo
   secrets `TAURI_SIGNING_PRIVATE_KEY(_PASSWORD)`.
7. Approve each release's signing request manually in SignPath (required).

## Reputation building (free, do from day one)
- Always download-link the same signed installer URL (GitHub Releases /
  doivoai.com), never re-host copies elsewhere.
- Publish SHA-256 checksums; keep product name, publisher and version
  metadata stable across releases.
- Submit false-positive reports to Microsoft if Defender flags a build
  (microsoft.com/wdsi/filesubmission) — free, and signed files clear faster.
- Optional later: Microsoft Store MSIX listing (Microsoft signs it, no
  SmartScreen) as a second channel.

## Paid fallbacks (only with explicit owner payment approval — none bought)
- Certum Open Source code signing ~€69/yr (individual, cloud signing).
- Azure Artifact/Trusted Signing: individuals US/Canada only — not eligible.
- EV certificate: instant SmartScreen reputation, several hundred $/yr.
