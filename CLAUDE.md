# Working rules

This repo is public. Treat everything committed here as published.

- **AI history:** keep the raw history in `ai-history/`, which git ignores. At the end of each phase, save a word-for-word copy of the main conversation and every thread. Never recreate it from memory or summarize it. Redact only API keys and passwords. If a thread uses helper agents, copy their raw transcripts as soon as they finish, because the export doesn't include them. It goes to the company directly, not through this repo.
- **Secrets:** never commit `.env` files, API keys, or passwords.
- **Decisions:** log them in `DECISIONS.md`: what we chose, what we rejected and why, what broke, and what we changed. Leave out anything that was shared privately.
- **Where we talk:** keep the main discussion and decisions in the main conversation. Start a separate thread only when the work needs one, and say so when it happens.
- **Commits:** commit in small steps with plain messages.
- **Before every push:** check what is staged and what the push will make public.
