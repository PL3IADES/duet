# Contributing to Duet

Thanks for helping out!

## Getting set up

```bash
npm install
cp .env.example .env.local
npm run dev
```

Before opening a pull request, make sure these pass:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Guidelines

- **Open an issue first** for anything bigger than a small fix, so we can agree
  on the approach before you spend time on it.
- **Keep provider code behind `MusicProvider`** (`src/lib/providers/types.ts`).
  App code shouldn't call Spotify or Apple APIs directly.
- **Never commit secrets.** That includes `.env.local`, Apple `.p8` keys and tokens.
- **Respect each service's terms.** Duet only moves song references and
  playlists, never audio.
- Keep pull requests focused: one feature or fix each.

## Adding a new music service

1. Implement `MusicProvider` in `src/lib/providers/<service>.ts`.
2. Set `capabilities` honestly. Sync logic relies on them.
3. Add the needed environment variables to `.env.example` with comments.
4. Document setup and limitations in the README.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).
