# Tailoring the résumé for a job posting

Every tailored résumé follows this document. It records what the research says, the rules that come from it, and the steps for each posting. The code that enforces the rules is `src/content/tailor.ts`; the approved wording is `src/content/approved-wording.json`; the build is `npm run tailor` (see the README).

## What the research says

The evidence is thinner than the advice industry suggests. Most numbers come from companies that sell résumé tools, so treat them as direction, not proof. These are the points the sources agree on.

1. **Match the posting's job title in the headline.** This is the most cited factor. Jobscan reports that applications whose résumé matched the posting's title had a 10.6 times higher interview rate (its State of the Job Search 2025, from activity on its own tool across about 2.5 million applications). That is a correlation among self-selected users, not a controlled test. In the same report, 55.3% of 384 recruiters said they filter candidates by job title, and 76.4% said they start by searching skills.
2. **Use the posting's exact phrasing.** Keyword filters and recruiter searches look for the words in the posting. Jobscan's guidance is to include natural variations but to prioritize "the most in-demand version (usually what appears in job postings)." If the posting says "LLM evaluations" and the résumé says "LLM Evals," a filter can miss it.
3. **The top of the page carries the most weight.** In TheLadders' eye-tracking study (30 recruiters, 2012), recruiters spent about 6 seconds on a first pass, and about 80% of that time on name, current and previous titles and companies, dates and education. The headline and summary are the only text near the top that can be tailored.
4. **Put the posting's skills and duties where they're expected.** SHRM and university career centers advise echoing the posting's skills in the skills section and its duties in the bullets, in plain text the parser can read.
5. **Don't stuff or stretch.** Recruiters distrust overly broad skill lists, and career centers warn that a headline should describe work actually done: "You can't just change it. That's lying."
6. **Ignore match-score targets.** The common "75% match" figure is vendor marketing (Jobscan) or unsourced (SHRM). There is no independent evidence for a number.

Sources:
- Jobscan, State of the Job Search 2025: https://www.jobscan.co/blog/interview-rates-study
- Jobscan, How to Write an ATS Resume: https://www.jobscan.co/blog/ats-resume/
- TheLadders eye-tracking study (2012): https://www.bu.edu/com/files/2018/10/TheLadders-EyeTracking-StudyC2.pdf
- SHRM, 5 Tips to Tailor Your Resume for ATS Review (2022): https://www.shrm.org/topics-tools/news/organizational-employee-development/5-tips-to-tailor-hr-resume-ats-review
- University at Buffalo Career Design Studio, 18 resume changes for ATS (2026): https://careerdesignstudio.buffalo.edu/blog/2026/04/06/18-resume-changes-you-should-make-to-get-past-the-ats-filtersand-why/
- Oregon State Ecampus, The Power (and Peril) of Job Titles (2026): https://careers.ecampus.oregonstate.edu/blog/2026/05/06/the-power-and-peril-of-job-titles/

Reviewed November 30, 2026. Revisit when new evidence turns up, and check our own results: the job-search ledger records which résumé went with each application, so the weekly review can compare reply rates for tailored and standard résumés.

## Rules

What a tailored résumé changes, in order of impact:

1. **Headline.** Use the approved headline closest to the posting's title. Never use a title Christian hasn't held or a skill he doesn't have.
2. **Summary.** Build it from the approved sentence bank so the first two sentences carry the posting's top requirements, in the posting's words where a phrasing swap allows it. Keep it to one or two short paragraphs.
3. **Phrasing swaps.** Where the résumé and the posting name the same thing differently, swap to the posting's wording, but only with a pair listed in `phrasing`.
4. **Skills.** Move the posting's required skills to the front of each group. Add a skill only if Christian has confirmed it (listed in `skills`).
5. **Bullets.** Put the bullets that prove the posting's requirements first. Hide a bullet only to keep the résumé the same length.

What never changes: facts, numbers, dates, titles held, employers, education, or anything not in `resume.json` or `approved-wording.json`. The build refuses an override that breaks these rules and lists every problem.

Lead with AI (decided December 15, 2026): the AI bullets come first in the current job, and the summary opens by saying the work is hands-on. Leave model version numbers off, because they date quickly. Don't claim PII redaction.

Writing style for anything new: plain sentences, no em dashes, no "·" separators, every sentence earns its place. Don't overstate: Christian's team built most of the work at his current job; he led it, and he writes the agent code himself.

## For each posting

1. **List the posting's key terms** in its own words: the title, required skills and tools, and the main duties. These go in the override's `keywords`.
2. **Sort each term into one of four groups:**
   - *Covered:* already in the résumé in the posting's words.
   - *Reword:* covered, but in different words. Use an approved phrasing swap.
   - *Ask:* Christian might have it but hasn't confirmed it. Ask him; don't add it.
   - *Missing:* he doesn't have it. Leave it out. It's interview prep, not résumé text.
3. **Write the override** (headline, summary, phrasing, skills, bullet order) following the rules above.
4. **Build it** with `npm run tailor -- <override.json>`. With `keywords` set, the script writes `keyword-report.json` beside the PDF: which terms the résumé covers, and which appear in the headline and summary. Aim to cover every term that's true, with the most important ones at the top. There is no target score.
5. **Read the top third** of page one as a recruiter would. It should answer "is this the person for this job?" in the posting's language.
6. **Save the PDF, the override, the keyword report and the four-group list** with the application in the job-search ledger, so we can always see what was sent.
7. **Anything new goes to Christian first:** a headline, a summary sentence, a bullet rewording, a phrasing swap or a skill that isn't approved yet. Once he approves it, add it to `approved-wording.json` so future postings can use it.
