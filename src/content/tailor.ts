import type { Bullet, Data } from '../types/content';

/**
 * Tailored résumés.
 *
 * A tailored résumé is resume.json plus a small override that reorders,
 * hides or swaps wording for one job posting. An override can only use
 * wording that already exists: the current text in resume.json, or an
 * alternative listed in approved-wording.json. It can't add a new claim.
 *
 * Overrides name the company and role, so they are kept out of this public
 * repo; `npm run tailor` (scripts/tailor.mjs) builds a PDF from one.
 */

/** Per-job changes, keyed by bullet id (see Experience.bullets in content.ts). */
export interface ExperienceOverride {
    /** Bullet ids to show first, in this order. Unlisted bullets follow in their usual order. */
    order?: string[];
    /** Bullet ids to leave off. */
    hide?: string[];
    /** Bullet id → replacement text. Each must be listed for that id in approved-wording.json. */
    text?: Record<string, string>;
}

export interface TailorOverride {
    /** Free-form label, e.g. the ledger id and company. Not rendered. */
    label?: string;
    /** Replacement headline. Must be the current one or listed in approved-wording.json. */
    eyebrow?: string;
    /** Replacement summary. Must be the current one or listed in approved-wording.json. */
    summary?: string;
    /** Job id → changes for that job's bullets. */
    experience?: Record<string, ExperienceOverride>;
    /** Skill category → items to move to the front of that category, in this order. */
    skills?: Record<string, string[]>;
}

/** Wording Christian has approved as alternatives to what's in resume.json. */
export interface ApprovedWording {
    eyebrow: string[];
    summary: string[];
    /** Bullet id → approved alternative texts for that bullet. */
    bullets: Record<string, string[]>;
}

const OVERRIDE_KEYS = new Set(['label', 'eyebrow', 'summary', 'experience', 'skills']);
const EXPERIENCE_KEYS = new Set(['order', 'hide', 'text']);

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
        if (override.summary === data.hero.summary || approved.summary.includes(override.summary)) {
            out.hero.summary = override.summary;
        } else {
            problems.push('Summary isn\'t the current one or listed in approved-wording.json.');
        }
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
