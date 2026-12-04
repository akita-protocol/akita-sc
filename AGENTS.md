# AGENTS.md

Algorand TypeScript contracts (`projects/akita-sc`) and the SDK published from them (`projects/akita-sdk`).

- Do not change a contract under `smart_contracts/` unless the person asked for that change. A request for tests, a review or an SDK change is not one: report what you found and ask.
- A write to TestNet or MainNet needs the person's go-ahead for that write. Say the network, the sender and the action first. An earlier go-ahead does not carry over.
- Nothing checks a push or a pull request on GitHub. `.github/workflows/akita-sc-ci.yaml` lists what a change has to pass: run those steps locally before you push, and say which ones you ran.
