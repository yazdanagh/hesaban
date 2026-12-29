# Hesaban — Probability Distributions in a Store Scenario

An interactive walkthrough of common probability distributions, told through a storefront scenario.

## Live site

- English: https://hesaban.online/
- Farsi / فارسی: https://hesaban.online/?lang=fa

## About

`index.html` is a single, self-contained, zero-backend HTML file. It includes an embedded SVG favicon, animated storefront and distribution graphics, Web Audio sound effects, and synced captions. The walkthrough has 9 scenes in both English and Farsi:

1. Store Scenario
2. Bernoulli
3. Binomial
4. Poisson
5. Exponential
6. Gamma
7. Normal
8. Uniform
9. Lognormal

## Contributing & Auto-Deploy

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch/PR workflow, local preview steps, and the pre-PR checklist.

Merges to `main` that change `index.html` deploy automatically to https://hesaban.online/ after the JavaScript syntax check passes. Add these GitHub repository secrets to activate deploys:

- `DEPLOY_SSH_KEY` — SSH private key (PEM) for the deploy user
- `DEPLOY_HOST` — server IP or hostname
- `DEPLOY_USER` — SSH user
