# Class 10 assessment: draft and result recovery

## What changed

The guidance page now saves a versioned draft with the current phase, answers, and whether the student generated results. A reload during the assessment returns to that phase, rather than showing scores for unfinished answers. After a completed assessment, a reload restores the results. A previous unversioned profile is recovered as an editable draft because the old format does not record completion. Existing saved answers are not deleted.

Progress stays in this browser's local storage. It is not a server account, a sync feature, or an encrypted backup. A blocked or unavailable store leaves the assessment usable and reports that the tab should stay open. No new student information is collected or transmitted. The generic course explorer remains usable without a finished assessment.

The recommendations still use the existing rules and dataset. The result card identifies its number as rule-based fit and no longer presents an arithmetic conversion as a student-population percentile. It is not a prediction of admission.

## Verification and build

From repository root (Node.js 22 or later):

```sh
node --test tests/class10-scoring.test.js tests/class10-progress.test.js
node --check guidance/app.compiled.js
```

`guidance/index.html` serves the checked-in `app.compiled.js`, not the JSX source. Regenerate it by transforming `guidance/app.js` with `@babel/core@7.28.5` and `@babel/plugin-transform-react-jsx@7.27.1` using transform options `{ babelrc: false, configFile: false, plugins: [[plugin, { pure: false }]] }` and writing the returned `code` to `guidance/app.compiled.js`. No compiler or browser-test dependency was added to the production app.

Browser check: serve the repo locally; open `/guidance/` in a clean profile. Enter a synthetic name, select a role using the keyboard, advance one phase, and refresh. The city phase should return without the My Results navigation. Complete the required choices and generate results; refresh again and verify the result returns. In a browser profile that blocks storage, the status should report that the assessment can continue while the tab is open.

On a shared device, choose **Clear this browser’s answers** at the foot of the guidance page and confirm. This resets the open form and removes both CareerOS Class 10 storage keys without removing unrelated site data. If the browser blocks storage operations or a key cannot be confirmed absent, the page says it could not verify removal. Close other guidance tabs before clearing; a still-open tab can save its own draft again.

Keyboard navigation: activate **Continue** or **Back** using Enter. The new phase heading should receive focus and be visible below the navigation, so the next Tab moves into that phase’s controls. A normal page load or restored draft does not steal focus.
