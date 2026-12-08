# AuraGen-AI

AuraGen is an adaptive UI demo that detects repeated validation failures in a fictional loan application and offers a guided layout tailored to the affected field. Both views share answers and validation.

## Run locally

Use Node.js 22.13 or newer on the Node 22 release line.

```powershell
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/). To see validation metadata over WebSockets, run `npm run dev:telemetry` in a second terminal.

## Demo

For a no-cost rehearsal, open the [simulated demo](http://localhost:3000/?layoutDemo=simulated). In development, this link always uses fresh simulated guides, even when a live API key or cached AI guide is available.

1. Click **Load sample application** in the empty form, then click **Submit demo application** twice within 30 seconds.
2. Click **Open guided section** to see the tailored step. Correct the income to ₹10,000 and click **Continue**. Correct the loan amount to ₹1,000 and click **Continue** again to return to standard view with both corrections.
3. In development, open [the timeout demo](http://localhost:3000/?layoutDemo=timeout) and repeat the same steps to see the built-in guide open at Finances.

Select **Use built-in guide** on the offer to open it immediately without a model call. You can also switch while generation is pending. The browser cancels the request, although a live attempt that already started still counts toward the limit.

Open **Adaptation diagnostics** to see the trigger, layout source, and elapsed time for each recent run from accepting the offer until the layout is ready. The panel compares that time with the two-second target. It keeps the five most recent runs in the browser tab. Select **Download CSV** to export those runs as diagnostic metadata. The CSV includes one row per field error present when you accept the guide, with the triggering field marked. The trigger row includes the time from the first to the latest failed submission. It excludes form answers.

The layout uses simulated generation by default and makes no paid calls. To run a small live test, add these settings to the Git-ignored `.env.local` file and restart Next.js.

```dotenv
OPENAI_API_KEY=your_key_here
AURAGEN_OPENAI_MODEL=gpt-6-luna
AURAGEN_OPENAI_MAX_CALLS=5
```

Each server process allows up to five live attempts with this configuration. Failed and timed-out requests count toward the limit. AuraGen caches validated AI layouts by field and error for the lifetime of the server process. A repeat can reuse the cached guide without spending an attempt. Once the limit is reached, uncached cases use simulated layouts. The counter resets on restart or during development reloads and applies separately to each server process. Set the limit to `0` to disable paid calls.

Form answers stay in the browser. The server receives the affected field ID, error code, and repeat count. The endpoint accepts JSON requests up to 256 bytes and rejects invalid input before calling the model. The layout validator checks that every field appears exactly once.

## Frontend accessibility regression check

Use fictional data in the simulated demo. Load the sample application and correct its income and loan amount before testing the loan purpose field. Select Other as the loan purpose and leave its description empty. Submit twice within 30 seconds to trigger the adaptive offer for that field.

- Enter a valid description while the offer is visible. The offer should clear without moving keyboard focus away from the description textarea.
- Clear the description and trigger the offer again. Choose **Stay in standard view**. Keyboard focus should return to the description textarea so it can be corrected immediately.
- Complete the description and submit again. Confirm that the other form answers remain intact.

These are manual regression steps for the focus-handling behavior introduced in pull request #11; they do not require a live model call.

## Guided-layout API smoke checks

With the development server running, use PowerShell to verify the request guard without making any live model calls. These deliberately invalid requests must be rejected before generation:

```powershell
curl.exe -i -X POST http://localhost:3000/api/guided-layout -H "Origin: http://localhost:3000" -H "Content-Type: text/plain" --data-binary "{}"
curl.exe -i -X POST http://localhost:3000/api/guided-layout -H "Origin: http://localhost:3000" -H "Content-Type: application/json" --data-binary "{"
$body = " " * 257
$body | curl.exe -i -X POST http://localhost:3000/api/guided-layout -H "Origin: http://localhost:3000" -H "Content-Type: application/json" --data-binary "@-"
```

The same-origin header is required by the endpoint; omitting it returns HTTP 403 before body validation. Expected HTTP statuses, in order: 415 (unsupported media type), 400 (malformed JSON), and 413 (oversized body). Do not use real financial information in smoke checks. The automated guide-body tests also cover streamed byte limits and invalid UTF-8.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
```
