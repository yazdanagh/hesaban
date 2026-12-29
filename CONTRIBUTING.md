# Contributing to Hesaban

Thanks for helping with the site. This is a short guide for teammates.

## Branching and pull requests

1. Start from the latest `main`.
2. Create a branch named for the work, for example `feature/...` or `fix/...`.
3. Open a pull request targeting `main`.
4. Wait for the JavaScript syntax check on the PR, then merge when it looks good.

Merging to `main` deploys `index.html` to [https://hesaban.online/](https://hesaban.online/) when the repository deploy secrets are set. See the [Contributing & Auto-Deploy](README.md#contributing--auto-deploy) section in the README.

## Local preview

Open `index.html` directly in a browser, or serve the repo root:

```bash
python3 -m http.server 8000
```

Then check:

- English: [http://localhost:8000/?lang=en](http://localhost:8000/?lang=en)
- Farsi: [http://localhost:8000/?lang=fa](http://localhost:8000/?lang=fa)
- Mobile layout in DevTools at `390x844`

## Pre-PR checklist

- [ ] Keep `index.html` 100% self-contained: zero backend and zero external CDN dependencies.
- [ ] Verify both English (`?lang=en`) and Farsi (`?lang=fa`). In Farsi RTL text, keep math formulas wrapped with `dir="ltr"` / `unicode-bidi: isolate`.
- [ ] Verify both desktop (`> 768px`) and mobile (`<= 768px`) with no vertical or horizontal overflow.
- [ ] Run a quick JS syntax check on the inline `<script>`:

```bash
python3 -c 'import pathlib,re,sys; html=pathlib.Path("index.html").read_text(encoding="utf-8"); m=re.search(r"<script>\n?(.*?)</script>", html, re.S); sys.exit("No inline <script> found in index.html") if not m else pathlib.Path("/tmp/hesaban-inline.js").write_text(m.group(1), encoding="utf-8")' && node --check /tmp/hesaban-inline.js
```
