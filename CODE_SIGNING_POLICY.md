# Code signing policy

Free code signing provided by SignPath.io, certificate by SignPath Foundation.

## What gets signed
- Only Windows binaries built from this public repository's own source code by
  GitHub Actions on GitHub-hosted runners, from a tagged release (`v*`):
  the Doivo Desktop NSIS installer (`Doivo Desktop_<version>_x64-setup.exe`)
  and the application executable it contains.
- Locally built binaries are never submitted for signing.
- No proprietary components are included in the signed package; the whole
  shipped application is MIT-licensed open source (see `LICENSE`).

## Roles
- **Authors**: Md Ayub Mondol (maintainer, VisualFizz / Doivo AI).
- **Reviewers**: Md Ayub Mondol. Contributions from non-committers require
  maintainer review before merge.
- **Approvers**: Md Ayub Mondol — every signing request is manually approved
  per release in SignPath before a signed build is published.

## Process
1. A version tag triggers `.github/workflows/windows-release.yml`.
2. GitHub Actions (GitHub-hosted `windows-latest`) builds the unsigned NSIS
   installer and uploads it as a workflow artifact.
3. The artifact is submitted to SignPath
   (`signpath/github-action-submit-signing-request`) for Authenticode signing.
4. The approver manually approves the request in SignPath.
5. CI downloads the signed installer, verifies the signature
   (`Get-AuthenticodeSignature`), re-signs it for the Tauri auto-updater
   (the updater signature must cover the final signed file), generates
   `latest.json` + SHA-256 checksums, and publishes the GitHub Release.
6. If signing is not configured or fails, the release is published unsigned
   and the release notes say so plainly, with the SmartScreen
   "More info → Run anyway" guidance.

All team members use multi-factor authentication on GitHub and SignPath.

## Verifying a download
- Publisher shown by Windows: **SignPath Foundation** (the certificate holder
  for the free open-source program).
- Compare the SHA-256 checksum in the release notes with your download.
- Source for every release is the matching tag in this repository.
