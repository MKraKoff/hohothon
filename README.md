# Ho Ho Hack, Track I - team Fixy

Work in progress: a payment agent for small companies, with safeguards enforced in server code and proven by
end-to-end tests. The product design is in [docs/produkt.md](docs/produkt.md) (in Polish).

The app in this repository is still the starting example (a store support chat). The payment agent is not built yet.

## Run the tests

Needs Node 24 (see `.nvmrc`) and an Anthropic API key.

```bash
nvm install && nvm use
npm ci
npx @e2e-dev/web install chromium
cp .env.example .env.local    # then set ANTHROPIC_API_KEY
npm run test:e2e
```

The e2e runner starts the dev server itself, or reuses one already running on port 3000. Add `-- --no-cache`
to send every agent step to the model.

## Code from before the hackathon

The starting point is the organizers' example [e2e-inc/e2e-ai-chat](https://github.com/e2e-inc/e2e-ai-chat),
commit `3c8c098`, MIT license (see [LICENSE](LICENSE)). The first code commit in this repository adds those
files unchanged, so everything after it is our own work.
