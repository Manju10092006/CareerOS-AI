# CareerOS Vercel routing and release boundaries

The site uses explicit HTML destinations in Vercel rewrites and legacy redirects. Do not enable `cleanUrls` while using those destinations: [Vercel requires extensionless rewrite destinations with that option enabled](https://vercel.com/docs/project-configuration/vercel-json#rewrites). The public named aliases remain extensionless because their source paths are defined that way.

- Static HTML: landing page and Class 10, Class 12, roadmaps and interview guidance. Class 10 scoring and draft persistence run in the browser. Its current HTML uses externally hosted React/Lucide and fonts, so a CDN outage may still affect the page.
- Jobs pages include same-origin Vercel jobs functions under `api/jobs/`. Live jobs require the application's Jooble service configuration.
- Graduate dashboard, saved jobs, sign-in/sign-up and resume flows rely on the Express auth, jobs and resume services and their persistence/configuration. Serving these HTML shells is not proof these services or sessions work. Before calling this a full release, verify intended Render origins, OAuth callbacks, CORS, storage and authenticated synthetic flows.

The route contract runs with `node --test tests/vercel-routing.test.js`. The local browser smoke uses a synthetic profile and bundled test-only copies of the existing CDN dependencies. Neither check is a substitute for a Vercel Preview smoke at the canonical URLs and a separate backend verification.
