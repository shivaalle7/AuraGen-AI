# AuraGen-AI final review demonstration and verification

This runbook is for a reviewer to reproduce the current adaptive loan form demo with **fictional** inputs. It is a checklist, not evidence that the checks have already passed.

## Prerequisites

- Install Node.js 22.13 or newer (Node 22 release line).
- Run `npm ci` and then `npm run dev` from the repository root.
- Open `http://localhost:3000/?layoutDemo=simulated` to avoid paid model calls.
- Optionally run `npm run dev:telemetry` in another terminal for WebSocket metadata.

## Guided correction walkthrough

1. Select **Load sample application** and submit the demo application twice within 30 seconds.
2. Verify that a guided-layout offer appears for a repeatedly invalid field.
3. Select **Open guided section**, correct income to ₹10,000, and continue.
4. Correct loan amount to ₹1,000 and continue. Confirm the standard form retains both values.
5. Repeat the scenario and choose **Use built-in guide**. Verify the flow works without a model key.
6. Open **Adaptation diagnostics**. Confirm recent trigger, layout source, and elapsed-time metadata appear; export CSV and check that it contains error metadata but not financial form answers.

## Timeout fallback verification

1. Open `http://localhost:3000/?layoutDemo=timeout` in development and repeat the sample application's two failed submissions.
2. Accept the guided offer and verify that the built-in guide opens when generation times out.
3. Repeat and select the built-in guide while generation is pending. Verify that the form remains usable and existing answers are preserved.
4. Record the actual layout source and elapsed time from Adaptation diagnostics; do not assume the two-second target was met.

## Keyboard and error recovery checks

1. Select **Other** as the loan purpose, leave its description blank, and submit twice within 30 seconds.
2. Type a valid description while the offer is visible. Confirm the offer clears without moving focus from the textarea.
3. Clear the description, trigger the offer again, and select **Stay in standard view**. Confirm focus returns to the textarea.
4. Complete the description and submit. Confirm other previously entered values remain intact.
5. Repeat with keyboard-only navigation and note any inaccessible control or focus trap.

## API rejection smoke checks

Use the commands in README's **Guided-layout API smoke checks** section. Expected responses for unsupported media type, malformed JSON, and oversized body are HTTP 415, 400, and 413 respectively. Keep the same-origin header in each command; otherwise the endpoint rejects the request with HTTP 403 before parsing the body. These are deliberately invalid requests; they should be rejected before a model call.

## Quality gate and evidence

Run the scripts that exist in the repository:

```powershell
npm run lint
npm run typecheck
npm test
```

Record each command's actual result, the date/time, and any failures. Do not mark a test as passed unless it was executed. Capture screenshots or a short screen recording of the fictional-data walkthrough for the review. Include the Git commit and pull request URLs for changes being demonstrated.

## Known boundaries

- This is a fictional financial application demo, not a loan decisioning or financial advice service.
- The simulated layout is the default and does not establish the quality of live model output.
- The diagnostics panel retains recent runs in the browser tab; it is not a persistent analytics backend.
- Passing this checklist does not independently establish internship attendance or dashboard eligibility.
