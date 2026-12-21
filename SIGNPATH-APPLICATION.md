# SignPath Foundation application — Doivo Desktop (ready to submit)

Apply at signpath.org → Open Source program, after: public repo pushed,
first release published, GitHub MFA on. Email: newmarketonlinebd@gmail.com.

- **Project**: Doivo Desktop
- **Description**: Free, open-source AI agent desktop app (Tauri 2 + React):
  floating assistant orb, Ctrl+Space Quick Ask, built-in skills, ask-first
  safety with confirm gates for delete/send/pay/install/password actions.
  Works in every language, free pooled AI APIs, no card or key needed.
- **Repository**: https://github.com/visualfizzagency/doivo-desktop (public)
- **License**: MIT (OSI-approved), no dual licensing, no proprietary
  components in the signed package
- **Website / download**: https://doivoai.com and GitHub Releases
- **Build**: GitHub Actions on GitHub-hosted `windows-latest` runners from
  tagged releases (`.github/workflows/windows-release.yml`); unsigned
  installer uploaded as a workflow artifact before signing submission
- **Signing target**: NSIS installer
  `Doivo Desktop_<version>_x64-setup.exe` (and the app executable inside it),
  manual approval by the maintainer for every release
- **Code signing policy**: `CODE_SIGNING_POLICY.md` in the repo root, linked
  from README and the download page, with the attribution
  "Free code signing provided by SignPath.io, certificate by SignPath
  Foundation"
- **Team**: Md Ayub Mondol (author/reviewer/approver), MFA enabled on
  GitHub and SignPath
- **Maintainer**: Md Ayub Mondol / VisualFizz
