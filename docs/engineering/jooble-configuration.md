# Job provider configuration

Set JOOBLE_API_KEY through the server's private environment configuration,
never source or browser code. Both the Vercel jobs functions and Express
jobs controller require explicit configuration for live provider calls.
Missing/blank configuration performs no provider request; Vercel routes
return 503, and the Express routes preserve the existing labeled local
fallback. Upstream failure messages are not returned or logged verbatim.

If a provider credential was previously committed, consider it exposed:
revoke/rotate it with the provider and configure the replacement privately
on each intended deployment. Removing a source fallback does not erase
repository history or revoke credentials. Do not share new values in chat,
issues, source, diffs or logs. Verify the intended Vercel and Render projects
separately before any live job request.

Run `node --test tests/jooble-config.test.cjs`. Tests replace fetch with a
synthetic in-process fixture and do not contact Jooble.
