# Hesaban — Interactive Visual Math Explainers

Hesaban is a zero-backend, bilingual (English + Farsi / فارسی) collection of interactive math explainers. The home page is a hub; each topic lives in its own folder so teammates can build and review pages independently.

## Live site

- Hub, English: https://hesaban.online/
- Hub, Farsi / فارسی: https://hesaban.online/?lang=fa
- Probability Distributions: https://hesaban.online/distributions/
- Exponents & Logarithms: https://hesaban.online/exponents-logarithms/
- Number Theory: https://hesaban.online/number-theory/
- RSA Cryptography: https://hesaban.online/rsa/
- Contributors: https://hesaban.online/contributors/
- 5 Core Principles: https://hesaban.online/principles/
- Contact: https://hesaban.online/contact/

## Structure

```
/
├── index.html                        # Top-level Hesaban home/hub page
├── shared/
│   ├── nav.css                       # Shared top navigation styles
│   ├── nav.js                        # Topic list, nav renderer, language sync
│   ├── hesaban-player.css            # Shared lesson-player chrome and mobile layout
│   └── hesaban-player.js             # Shared playback, language, mode, and speed controls
├── distributions/
│   └── index.html                    # 9-scene Probability Distributions explainer
├── exponents-logarithms/
│   └── index.html                    # Bilingual starter page, ready to populate
├── number-theory/
│   ├── index.html                    # Phase 1 course index
│   ├── divisibility/index.html       # Modules 1–2
│   ├── congruences/index.html        # Modules 3–4
│   ├── periodic-powers/index.html    # Modules 5–6
│   └── shared/                       # Fonts, playback, math, and canvas helpers
├── rsa/
│   └── index.html                    # 7-scene RSA Cryptography explainer
├── contributors/
│   ├── index.html                    # Bilingual contributors page
│   └── images/                       # Contributor portraits
├── principles/
│   └── index.html                    # Bilingual 5 core principles page
├── contact/
│   └── index.html                    # Bilingual contact page
├── GUIDELINES.md                     # Vision and design principles
├── CONTRIBUTING.md
└── README.md
```

## Probability Distributions

`distributions/index.html` is a self-contained explainer with an embedded SVG favicon, animated storefront and distribution graphics, Web Audio sound effects, and synced captions. It uses the shared top navigation. The walkthrough has 9 scenes in both English and Farsi:

1. Store Scenario
2. Bernoulli
3. Binomial
4. Poisson
5. Exponential
6. Gamma
7. Normal
8. Uniform
9. Lognormal

## Number Theory

Phase 1 of the bilingual Number Theory course lives under `number-theory/`. Three animated lessons cover Modules 1–6 and then link into RSA:

1. Divisibility & the Euclidean Algorithm — `/number-theory/divisibility/`
2. Congruences & the Chinese Remainder Theorem — `/number-theory/congruences/`
3. Fermat & Euler — `/number-theory/periodic-powers/`

## RSA Cryptography

`rsa/index.html` is a self-contained explainer with the same playback chrome, canvas animation, bilingual captions, and shared navigation. The walkthrough has 7 scenes in both English and Farsi:

1. The Asymmetric Idea
2. The Trapdoor
3. The Hidden Cycle
4. Lock & Key
5. Encrypt & Decrypt
6. Sandbox & Eve
7. Digital Signatures

## Guidelines

See [GUIDELINES.md](GUIDELINES.md) for the eight principles: curated high-craft pages, visualization first, quick review, a consistent experience, memorable examples, concrete numbers, true English–Farsi parity, and zero-friction access.

## Contributing & Auto-Deploy

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch/PR workflow, how to add a topic page, local preview steps, and the pre-PR checklist. Read [GUIDELINES.md](GUIDELINES.md) before designing a new page.

Merges to `main` that change the site deploy automatically to https://hesaban.online/ after the JavaScript syntax check passes. Add these GitHub repository secrets to activate deploys:

- `DEPLOY_SSH_KEY` — SSH private key (PEM) for the deploy user
- `DEPLOY_HOST` — server IP or hostname
- `DEPLOY_USER` — SSH user
