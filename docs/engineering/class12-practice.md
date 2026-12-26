# Class 12 local practice — route, behaviour and evidence

This note describes the public **CareerOS-AI** repository only. It is not the private `careeeros` project, and does not establish which branch a signed-in Vercel deployment uses.

## Route and shipped artifact

At public base d8ef2f98e53554aaba477c92db6b79f03f071c59, `vercel.json` rewrites `/class-12` to `/class-12/index.html`. The checked-in HTML loads `/class-12/app.compiled.js` with React UMD. The adjacent `class-12/app.js` implements an older DOM-based flow and is **not loaded** by this entry. No corresponding Class 12 JSX/TSX source or build script was found in the exact tree; this narrowly edits the existing maintained shipped React artifact, rather than incorrectly modifying the legacy script or replacing the interface.

The Class 10 `/guidance` route, saved local answers, and shared-device clear control are unaffected. Class 12 is a separate in-memory onboarding/dashboard surface, not a connected account, admissions service or question-provider API. Refreshing the page clears this session's Class 12 profile and practice history. The existing confirmed reset clears them without altering Class 10 saved progress.

## What is actually available

The local checked-in question bank contains:

| Local practice bank | Subjects and item counts | Total |
|---|---|---:|
| JEE Main | Physics 8, Chemistry 8, Maths 8 | 24 |
| NEET | Biology 5, Physics 2, Chemistry 2 | 9 |
| CLAT | Legal 3, English 2 | 5 |

These are small illustrative practice items, not licensed official complete exam papers, validated exams, chapter coverage or admission predictions. The prior UI offered many exams without a bank and silently supplied JEE physics questions for unavailable choices; it also promised 10/20/30 items regardless of bank size and displayed an estimated national percentile from a small local score.

The revised practice component offers only banks matching the selected stream and actual supported subjects. PCB starts with NEET Biology, Commerce/Arts with CLAT Legal, PCM/PCMB with the first eligible local bank. It does not fall back to a different exam or subject. Quick/Extended/Largest choices select up to 10/20/30 questions from the selected subject and report the actual bounded available count; with a tiny bank the choices may yield the same count. Requests for nonexistent banks or subjects cannot start a mislabeled set. Sampling uses a standard in-place shuffle over a copied bank.

Practice points retain the existing illustrative scheme, not the official marking of any exam: +4 per unassisted correct answer, −1 per unassisted wrong answer, zero for skipped questions or questions whose solution was revealed before submission. Solution review remains available; it marks a question as assisted even if answered first and prevents its contribution to points. All questions remain in the denominator (4 × actual count); displayed points percentage is floored at zero while raw practice points can be negative. Assisted, correct, wrong and skipped are distinct counts. The progress report uses unassisted-correct / all questions and reports the local points, not predicted percentiles. Rapid repeat submission only records one result. The home practice-planning heuristic remains illustrative and is labeled as such, not actual exam readiness or admission probability.

The Exam Explorer and College Finder remain separate exploration tools and keep the prior official-source cutoff disclaimer. Always verify eligibility, dates, scores and admissions with the relevant official authority. No current external admissions data is imported or verified by this patch.

## Tests and local run

From repository root, Node 18+:

```sh
node --test tests/class12-practice.test.cjs tests/class12-entry.test.cjs tests/class12-admissions.test.cjs
```

The tests load the shipped compiled script from the actual HTML entry, instantiate React components through a deterministic hook/element fixture, and exercise PCB/Commerce/Arts defaults, PCMB available banks, actual counts, refusal of unsupported choices, assisted scoring, repeat-submission protection, zero score for all skipped questions, and the existing local reset/new-profile and official admissions-source behavior. All profiles and responses are synthetic. This is mounted component contract verification, not real browser rendering, a hosted deployment or evidence the question answers are complete/independently validated.

Optional real Chromium functionality check against the same shipped entry (existing local test-only Chromium, playwright-core, and pinned React 18 UMD script files; no CDN/provider requests):

```sh
CAREER_CHROMIUM=/path/to/chromium \
CAREER_REACT_UMD=/path/to/react.production.min.js \
CAREER_REACT_DOM_UMD=/path/to/react-dom.production.min.js \
NODE_PATH=/path/to/test-node_modules \
node tests/class12-practice.browser.cjs
```

The harness binds a disposable server to 127.0.0.1 and routes the React CDN URLs to supplied local fixtures, blocking other external requests. It mounts the actual shipped practice component with a synthetic profile and checks the Commerce/CLAT path, solution-assisted scoring, and absence of percentile in a real browser. It does not test visual parity, real applicant/student data, provider accounts or Vercel. A writable isolated browser profile is required. No new application dependency is added.

## Release scope

No deployment, external job/AI provider, authentication or private-repository changes. Existing static exam details and third-party script availability remain separate audit work; require actual current official eligibility/content review, pinned/safe frontend dependencies, accessible browser regression and verified Vercel identity before any production claim. The illustrative bank is not large enough for full exam simulations. Future expansion should add reviewed/provenance-cleared question sets and validated practice results, not disguise an absent bank or invent a percentile.
