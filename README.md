# Christian Festa résumé site

Live at https://cvfesta.github.io/resume. All content lives in `src/content/resume.json`; the site, the résumé pages (`/print`, `/print/full`, `/print/plain` and the contract versions) and the PDFs all read from it. Pushing to `main` deploys.

## Tailored résumés

A tailored résumé is `resume.json` plus a small override file for one job posting. The override can set an approved headline, build the summary from an approved sentence bank, swap phrases for the posting's wording, add confirmed skills, and reorder or hide bullets. Everything new it uses comes from `src/content/approved-wording.json`. It can't add anything new: every line still comes from `resume.json` or the approved list. The research behind it and the step-by-step process for each posting are in [docs/TAILORING.md](docs/TAILORING.md); the rules are enforced in `src/content/tailor.ts`.

```json
{
  "label": "a240 Example Co, Lead AI Platform Engineer",
  "keywords": ["AI platform", "AWS Bedrock", "LLM evaluations", "TypeScript"],
  "eyebrow": "Applied AI Architect and AI Platform Lead",
  "summary": [["ai-platforms-aws", "agentcore-hands-on", "evals-observability"]],
  "phrasing": { "Amazon Bedrock": "AWS Bedrock", "LLM Evals": "LLM Evaluations" },
  "experience": {
    "pcg": { "order": ["pcg-multi-agent", "pcg-evals"], "hide": ["pcg-budget"] }
  },
  "skills": { "Engineering": ["TypeScript", "Node.js", "Python"] }
}
```

Build the PDF (needs Playwright with Chromium: `npm i -g playwright && npx playwright install chromium`):

```
npm run tailor -- path/to/override.json [--page print|full|plain] [--contract] [--out file.pdf]
```

It saves `tailored/<override name>/Christian Festa - Resume.pdf`. An empty override (`{}`) gives the standard résumé. Overrides and PDFs name companies, so they stay out of this public repo (`tailored/` is gitignored); the job-search ledger keeps them with each application.

Bullet and job `id`s in `resume.json` are what overrides point at. Reword a bullet's text freely, but never rename an existing id. If an override refers to an id, headline or skill that doesn't exist, or to wording that isn't approved, the build stops and lists every problem instead of making a PDF.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type aware lint rules:

- Configure the top-level `parserOptions` property like this:

```js
export default {
  // other rules...
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    project: ['./data.json', './tsconfig.node.json'],
    tsconfigRootDir: __dirname,
  },
}
```

- Replace `plugin:@typescript-eslint/recommended` to `plugin:@typescript-eslint/recommended-type-checked` or `plugin:@typescript-eslint/strict-type-checked`
- Optionally add `plugin:@typescript-eslint/stylistic-type-checked`
- Install [eslint-plugin-react](https://github.com/jsx-eslint/eslint-plugin-react) and add `plugin:react/recommended` & `plugin:react/jsx-runtime` to the `extends` list
