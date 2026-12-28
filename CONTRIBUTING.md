# Contributing

Thanks for your interest in contributing. This project is open source
under the MIT License (see [LICENSE](LICENSE)).

## Getting started

```bash
git clone https://github.com/<owner>/<repo>.git
cd <repo>
npm install
cp .env.example .env   # fill in your own Supabase values
npm run dev
```

## Before opening a pull request

- Run `npm test` — all tests must pass.
- Run `npm run build` — the production build must succeed.
- Keep changes focused: one feature or fix per pull request.
- UI text must stay in English, in the existing grey/black/white style.
- Never commit real secrets. `.env` is gitignored; only the public
  Supabase URL and anon/publishable key may ever appear in frontend
  environment variables — never the `service_role` key.

## Reporting bugs

Open an issue with steps to reproduce, what you expected, and what
happened instead. Screenshots help.
