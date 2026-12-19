# Class 12 college and admissions evidence

The public Class 12 page loads `app.compiled.js`. College Finder is an unranked example directory, not an admission predictor. Students can choose an entrance exam and college type and shortlist examples during the current visit to the tab. It does not collect an exam score, rank, or seat category and does not display unsourced fee bands, placement figures, numeric cutoffs or chance labels. The Exam Explorer keeps its Cut-offs tab as a route to official information.

For JoSAA-participating programs, [JoSAA's official opening and closing ranks](https://josaa.nic.in/or-cr/) links to the current and previous rank tables. Check the correct year, round, institute, program, quota, seat category, seat pool and rank type. Other exams link to their own existing official site; JoSAA is not a replacement for their counseling authorities. Past ranks do not guarantee admission.

If a future feature compares historical ranks in-app, verify the source, reuse rights, exact table fields and rank semantics first. Do not reuse the inactive sample thresholds as data or infer ranks from marks. This change does not rewrite the unreferenced legacy `class-12/app.js`, and does not change the separate private deployment.

Verification: `node --test tests/class12-entry.test.cjs tests/class12-admissions.test.cjs`. The entry regression and admissions regressions load the script selected by the shipped Class 12 HTML. The React stub checks local routing and UI output; it is not a browser check or live admissions integration.
