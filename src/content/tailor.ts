import type { Bullet, Data } from '../types/content';

/**
 * Tailored résumés. The research and rules behind this are in docs/TAILORING.md.
 *
 * A tailored résumé is resume.json plus a small override for one job posting.
 * An override can only use wording Christian has approved: what's already in
 * resume.json, or what's listed in approved-wording.json (headlines, summary
 * sentences, bullet rewordings, phrasing swaps, extra skills). It can't add a
 * new claim. Overrides name the company and role, so they stay out of this
 * public repo; `npm run tailor` (scripts/tailor.mjs) builds a PDF from one.
 */

/** Per-job changes, keyed by bullet id (see Experience.bullets in content.ts). */
export interface ExperienceOverride {
    /** Bullet ids to show first, in this order. Unlisted bullets follow in their usual order. */
    order?: string[];
    /** Bullet ids to leave off. */
    hide?: string[];
    /** Bullet id → replacement text. Each must be listed for that id in approved-wording.json `bullets`. */
    text?: Record<string, string>;
}

export interface TailorOverride {
    /** Free-form label, e.g. the ledger id and company. Not rendered. */
    label?: string;
    /** The posting's key terms, in its own words. Not rendered; the tailor
     *  script reports which ones the finished résumé covers. */
    keywords?: string[];
    /** Replacement headline. Must be the current one or listed in `eyebrow`. */
    eyebrow?: string;
    /** Summary built from the approved sentence bank: one array of sentence ids per paragraph. */
    summary?: string[][];
    /** Job id → changes for that job's bullets. */
    experience?: Record<string, ExperienceOverride>;
    /** Skill category → items to move to the front of that category, in this order
     *  (use the item's wording after any phrasing swaps). */
    skills?: Record<string, string[]>;
    /** Skill category → extra items to add. Each must be listed for that category in `skills`. */
    addSkills?: Record<string, string[]>;
    /** Phrase → posting's phrase, applied to the summary, bullets and skills. Each pair
     *  must be listed in `phrasing`. */
    phrasing?: Record<string, string>;
}

/** Wording Christian has approved, beyond what's in resume.json. */
export interface ApprovedWording {
    /** Alternative headlines. */
    eyebrow: string[];
    /** Sentence bank for tailored summaries: id → sentence. `{YEARS}` is filled in as usual. */
    summarySentences: Record<string, string>;
    /** Bullet id → approved alternative texts for that bullet. */
    bullets: Record<string, string[]>;
    /** Phrase as it appears in the résumé → approved ways to say the same thing. */
    phrasing: Record<string, string[]>;
    /** Skill category → skills Christian has confirmed that aren't in resume.json. */
    skills: Record<string, string[]>;
}

const OVERRIDE_KEYS = new Set(['label', 'keywords', 'eyebrow', 'summary', 'experience', 'skills', 'addSkills', 'phrasing']);
const EXPERIENCE_KEYS = new Set(['order', 'hide', 'text']);

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Returns a copy of `data` with the override applied. Throws with every
 *  problem listed if the override refers to anything that doesn't exist or
 *  uses wording that hasn't been approved. */
export function applyOverride(data: Data, approved: ApprovedWording, override: TailorOverride): Data {
    const problems: string[] = [];
    const out: Data = JSON.parse(JSON.stringify(data));

    for (const key of Object.keys(override)) {
        if (!OVERRIDE_KEYS.has(key)) problems.push(`Unknown override field "${key}".`);
    }

    if (override.eyebrow !== undefined) {
        if (override.eyebrow === data.hero.eyebrow || approved.eyebrow.includes(override.eyebrow)) {
            out.hero.eyebrow = override.eyebrow;
        } else {
            problems.push(`Headline "${override.eyebrow}" isn't in approved-wording.json.`);
        }
    }

    if (override.summary !== undefined) {
        const paragraphs = override.summary.map((ids) => ids.map((id) => {
            const sentence = approved.summarySentences[id];
            if (sentence === undefined) problems.push(`No summary sentence "${id}" in approved-wording.json.`);
            return sentence ?? '';
        }).join(' '));
        const used = override.summary.flat();
        if (new Set(used).size !== used.length) problems.push('The summary uses a sentence twice.');
        if (!paragraphs.length || paragraphs.some((paragraph) => !paragraph.trim())) problems.push('The summary has an empty paragraph.');
        out.hero.summary = paragraphs.join('\n\n');
    }

    for (const [jobId, change] of Object.entries(override.experience ?? {})) {
        const job = out.experience.find((exp) => exp.id === jobId);
        if (!job) {
            problems.push(`No job with id "${jobId}".`);
            continue;
        }
        for (const key of Object.keys(change)) {
            if (!EXPERIENCE_KEYS.has(key)) problems.push(`Unknown field "${key}" for job "${jobId}".`);
        }
        const byId = new Map<string, Bullet>(job.bullets.map((bullet) => [bullet.id, bullet]));
        const check = (id: string, what: string) => {
            if (!byId.has(id)) problems.push(`${what}: job "${jobId}" has no bullet "${id}".`);
            return byId.has(id);
        };

        for (const [id, text] of Object.entries(change.text ?? {})) {
            if (!check(id, 'text')) continue;
            if ((approved.bullets[id] ?? []).includes(text)) byId.get(id)!.text = text;
            else problems.push(`New wording for "${id}" isn't in approved-wording.json.`);
        }

        const hidden = new Set((change.hide ?? []).filter((id) => check(id, 'hide')));
        const first = (change.order ?? []).filter((id) => check(id, 'order'));
        if (new Set(first).size !== first.length) problems.push(`order for job "${jobId}" lists a bullet twice.`);
        const rest = job.bullets.filter((bullet) => !first.includes(bullet.id));
        job.bullets = [...first.map((id) => byId.get(id)!), ...rest].filter((bullet) => !hidden.has(bullet.id));
    }

    for (const [category, items] of Object.entries(override.addSkills ?? {})) {
        const group = out.skills.find((skill) => skill.category === category);
        if (!group) {
            problems.push(`No skill category "${category}".`);
            continue;
        }
        for (const item of items) {
            if (!(approved.skills[category] ?? []).includes(item)) problems.push(`Skill "${item}" isn't approved for "${category}".`);
            else if (!group.items.includes(item)) group.items.push(item);
        }
    }

    // Phrasing swaps: whole-phrase replacements across the summary, bullets and skills.
    for (const [from, to] of Object.entries(override.phrasing ?? {})) {
        if (!(approved.phrasing[from] ?? []).includes(to)) {
            problems.push(`Phrasing "${from}" → "${to}" isn't in approved-wording.json.`);
            continue;
        }
        const pattern = new RegExp(`(?<![\\w-])${escapeRegExp(from)}(?![\\w-])`, 'g');
        let hits = 0;
        const swap = (text: string) => text.replace(pattern, () => {
            hits++;
            return to;
        });
        out.hero.summary = swap(out.hero.summary);
        for (const job of out.experience) for (const bullet of job.bullets) bullet.text = swap(bullet.text);
        for (const group of out.skills) group.items = group.items.map(swap);
        if (!hits) problems.push(`Phrasing "${from}" doesn't appear anywhere in this résumé.`);
    }

    for (const [category, lead] of Object.entries(override.skills ?? {})) {
        const group = out.skills.find((skill) => skill.category === category);
        if (!group) {
            problems.push(`No skill category "${category}".`);
            continue;
        }
        const missing = lead.filter((item) => !group.items.includes(item));
        if (missing.length) problems.push(`Skill category "${category}" has no ${missing.map((m) => `"${m}"`).join(', ')}.`);
        const first = lead.filter((item) => group.items.includes(item));
        group.items = [...first, ...group.items.filter((item) => !first.includes(item))];
    }

    if (problems.length) {
        throw new Error(`Tailored résumé override has problems:\n- ${problems.join('\n- ')}`);
    }
    return out;
}
