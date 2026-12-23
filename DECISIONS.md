# Decisions

What we chose, what we rejected and why, what broke, and what we changed. Newest entries go at the bottom.

## Setup

### 1. Keep the raw AI history out of the public repo (2026-12-23)

- **Chose:** save it in `ai-history/`, which git ignores, and send it to the company directly.
- **Rejected:** committing it here. It may include private conversations, and a public commit can't be fully taken back.

### 2. Export the original transcripts instead of rewriting them (2026-12-23)

- **Chose:** download each cloud conversation with `claude --teleport <session id>` and keep the transcript file it saves.
- **Rejected:** having the AI retype or summarize the conversation, because that isn't a true copy.
- **What broke:** the first tries saved nothing. One stopped at a startup prompt, and another was closed before it wrote the file.
- **What we changed:** start without extra tool servers so there is no prompt, then exit cleanly so the file is saved.
- **Known gaps:** the copy doesn't include the step-by-step transcripts of helper agents, only what they were asked and what they reported back. For the first research thread, we recovered those steps from the cloud session's event log instead. The model's private reasoning is blank. If a long conversation is compacted, the earlier messages are missing from later copies, so we export at the end of each phase.

## Product

### 3. The problem to work on (2026-12-23)

- **Chose:** leads have no good reason to say "not now" or "not for me" before a call, so everyone finds out during it. Under Atrios's [public terms](https://www.atrios.com/terms) (effective December 16, 2026), a cancelled call pays the lead no reward, so honesty costs them. Leads also need to understand what the vendor does before they can say no early.
- **Rejected:** a pre-call brief with a readiness score. The public terms already include vendor briefs, reward holds, and post-call feedback, so it would mostly repeat what exists.
- **Open risk:** if honesty is rewarded, people could farm that too.
