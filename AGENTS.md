# AGENTS.md

Algorand TypeScript contracts (`projects/akita-sc`) and the SDK published from them (`projects/akita-sdk`).

- Do not change a contract under `smart_contracts/` unless the person asked for that change. A request for tests, a review or an SDK change is not one: report what you found and ask.
- A write to TestNet or MainNet needs the person's go-ahead for that write. Say the network, the sender and the action first. An earlier go-ahead does not carry over.
- CI decides whether a change is done: `.github/workflows/akita-sc-ci.yaml`.
