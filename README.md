# Anonymous Google Sheet Username Toggle

A minimal GitHub Pages frontend backed by Google Apps Script. Anonymous visitors
can:

1. enter a username;
2. look it up in `Sheet1!A:A`;
3. see the corresponding Boolean from column B; and
4. click **Alter** to toggle that Boolean.

The target spreadsheet is:

https://docs.google.com/spreadsheets/d/1vRbaX8DO7dN-N7QHP9FlIE4KiHn9KjYaVfbAseKoqmU/edit

## Architecture

```text
Anonymous browser → GitHub Pages → Apps Script web app → Google Sheet
```

The public frontend contains no Google API key, OAuth token, service-account
key, or other secret. Apps Script runs as the deploying account and exposes only
two fixed operations: status lookup and Boolean toggle. It validates usernames,
serializes concurrent writes, and applies a short per-username toggle cooldown.

Because the endpoint intentionally accepts anonymous requests, anyone who knows
the site or endpoint can use these two operations. Do not use this design for
sensitive usernames or security-critical Boolean values.

## Deploy the Apps Script backend

1. Visit https://script.google.com and create a **New project**.
2. Replace the contents of `Code.gs` with [`backend/Code.gs`](backend/Code.gs).
3. Open **Project Settings**, enable **Show "appsscript.json" manifest file**,
   and replace that manifest with [`backend/appsscript.json`](backend/appsscript.json).
4. Select **Deploy → New deployment → Web app**.
5. Set **Execute as** to **Me**.
6. Set **Who has access** to **Anyone**.
7. Deploy, authorize access to the spreadsheet, and copy the URL ending in
   `/exec`. Keep using the `/exec` production URL, not the `/dev` test URL.
8. Put that URL in [`config.js`](config.js):

   ```js
   export const CONFIG = Object.freeze({
     backendUrl: "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec",
   });
   ```

When backend code changes, create a new deployment version in Apps Script.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Run tests

```bash
deno test
```

The tests mock the Apps Script endpoint and never modify the live spreadsheet.

## Publish with GitHub Pages

Push the files to the default branch, then in the repository choose
**Settings → Pages → Deploy from a branch → main / (root)**.
