# Contributing to Hesaban

Thanks for helping with the site. This is a short guide for teammates.

Read [GUIDELINES.md](GUIDELINES.md) first. It describes the vision and design principles for every Hesaban page.

## Branching and pull requests

1. Start from the latest `main`.
2. Create a branch named for the work, for example `feature/...` or `fix/...`.
3. Open a pull request targeting `main`.
4. Wait for the JavaScript syntax check on the PR, then merge when it looks good.

Merging to `main` deploys the static site to [https://hesaban.online/](https://hesaban.online/) when the repository deploy secrets are set. See the [Contributing & Auto-Deploy](README.md#contributing--auto-deploy) section in the README.

## How to add a new topic page

1. Create `<topic>/index.html` as a bilingual, zero-backend page. Start from `exponents-logarithms/index.html` if you want a blank canvas. Load `../shared/nav.css` and `../shared/nav.js` with `data-root=".."`.
2. For an interactive lesson with canvas scenes and playback, also load `../shared/hesaban-player.css` and `../shared/hesaban-player.js` (plain `<script src>`, so `file://` works). Keep that page's scenes, drawings, captions, and sandboxes in the topic folder; let `window.HesabanPlayer` own language, Animate / Slides, Play/Pause icons, Slow / Normal / Fast speed, sound toggle, and keyboard chrome.
3. Register the topic in `shared/nav.js` (the `TOPICS` list) and add a card on the root `index.html` hub.
4. Open a pull request into `main`.

Keep topic work inside that topic folder whenever you can, so parallel pages do not collide.

## Local preview

Serve the repo root:

```bash
python3 -m http.server 8000
```

Then check:

- Hub, English: [http://localhost:8000/?lang=en](http://localhost:8000/?lang=en)
- Hub, Farsi: [http://localhost:8000/?lang=fa](http://localhost:8000/?lang=fa)
- Distributions: [http://localhost:8000/distributions/?lang=en](http://localhost:8000/distributions/?lang=en)
- Exponents & Logarithms: [http://localhost:8000/exponents-logarithms/?lang=fa](http://localhost:8000/exponents-logarithms/?lang=fa)
- Number Theory: [http://localhost:8000/number-theory/?lang=en](http://localhost:8000/number-theory/?lang=en)
- RSA Cryptography: [http://localhost:8000/rsa/?lang=en](http://localhost:8000/rsa/?lang=en)
- Contributors: [http://localhost:8000/contributors/?lang=fa](http://localhost:8000/contributors/?lang=fa)
- 5 Core Principles: [http://localhost:8000/principles/?lang=en](http://localhost:8000/principles/?lang=en)
- Contact: [http://localhost:8000/contact/?lang=fa](http://localhost:8000/contact/?lang=fa)
- Mobile layout in DevTools at `390x844`

You can also open the HTML files directly. Shared nav links use relative paths so `file://` works.

## Pre-PR checklist

- [ ] Follow [GUIDELINES.md](GUIDELINES.md): visualization first, tight synced notes, bilingual EN/FA, and the shared navy + gold language.
- [ ] Keep pages zero-backend, with no external CDN dependencies. Topic pages may load `shared/nav.css` and `shared/nav.js`. Interactive lesson pages should also load `shared/hesaban-player.css` and `shared/hesaban-player.js`.
- [ ] Verify both English (`?lang=en`) and Farsi (`?lang=fa`). In Farsi RTL text, keep math formulas wrapped with `dir="ltr"` / `unicode-bidi: isolate`.
- [ ] Verify both desktop (`> 768px`) and mobile (`<= 768px`) with no vertical or horizontal overflow. On `/distributions/` and `/rsa/`, the mobile `100dvh` layout should still fit one phone viewport under the slim shared nav.
- [ ] Confirm the shared nav highlights the active topic and keeps `?lang=` when switching tabs.
- [ ] Run a JS syntax check on every HTML file's inline scripts and on `shared/*.js`:

```bash
python3 - <<'PY'
import pathlib, re, subprocess, sys, tempfile, os
root = pathlib.Path(".")
errors = []

def check_source(label, source):
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as fh:
        fh.write(source)
        tmp = fh.name
    try:
        result = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
        if result.returncode != 0:
            errors.append(f"{label}: {result.stderr.strip()}")
    finally:
        os.unlink(tmp)

for html_path in sorted(root.rglob("*.html")):
    if ".git" in html_path.parts:
        continue
    html = html_path.read_text(encoding="utf-8")
    scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html, flags=re.S | re.I)
    for i, source in enumerate(scripts):
        if source.strip():
            check_source(f"{html_path} inline script {i+1}", source)

for js_path in sorted((root / "shared").rglob("*.js")):
    result = subprocess.run(["node", "--check", str(js_path)], capture_output=True, text=True)
    if result.returncode != 0:
        errors.append(f"{js_path}: {result.stderr.strip()}")

if errors:
    print("\n".join(errors), file=sys.stderr)
    sys.exit(1)
print("JS syntax OK")
PY
```
