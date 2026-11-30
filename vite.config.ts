import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyOverride, type ApprovedWording, type TailorOverride } from './src/content/tailor';
import type { Data } from './src/types/content';

const contentFile = (name: string) => fileURLToPath(new URL(`./src/content/${name}`, import.meta.url));
const readJson = <T,>(file: string): T => JSON.parse(readFileSync(file, 'utf-8')) as T;

/** With RESUME_OVERRIDE=<path to an override .json>, the build uses a tailored
 *  copy of resume.json (see src/content/tailor.ts). Without it, nothing changes. */
function tailoredResume(): Plugin | undefined {
  const overrideFile = process.env.RESUME_OVERRIDE;
  if (!overrideFile) return undefined;
  const resumeFile = contentFile('resume.json');
  const tailored = applyOverride(
    readJson<Data>(resumeFile),
    readJson<ApprovedWording>(contentFile('approved-wording.json')),
    readJson<TailorOverride>(overrideFile),
  );
  return {
    name: 'tailored-resume',
    enforce: 'pre',
    load(id) {
      if (id.split('?')[0] === resumeFile) return JSON.stringify(tailored);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailoredResume()],
  base: "/resume/"
});
