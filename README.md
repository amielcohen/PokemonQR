# Pokémon Treasure Hunt (working title)

Android-first multiplayer QR treasure hunt. Expo (React Native, TypeScript) app + Supabase (Postgres, Auth, Realtime).
Product spec: `PRODUCT_SPEC.md` in the project files. Technical plan: see the project's "MVP technical plan" doc.

## Architecture rules

- Clients **read** through row-level security and **write only through Postgres functions** (`supabase.rpc(...)`).
  Every game action is one transaction that checks membership, game status and the deadline on server time.
- The Pokémon catalog lives in `src/catalog/catalog.json`. The same file is bundled in the app and seeded into
  the database (`scripts/build-catalog-sql.mjs`), so both always agree.
- Layout must work right-to-left: use `start`/`end`, never `left`/`right`, for margins and positions.

## Project layout

```
src/app/            screens (Expo Router)
src/lib/            Supabase client, auth, data hooks
src/i18n/           English and Hebrew strings, RTL switching
src/catalog/        151 species, items, evolutions (generated)
supabase/migrations database schema, policies, server functions
supabase/tests      SQL tests, run with npm run test:db
scripts/            catalog generators, DB test runner
```

## One-time setup

1. **Supabase project** at https://supabase.com (Free is fine for development; use Pro for load tests).
   Then: `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase db push`.
2. **Google OAuth client** in Google Cloud Console: APIs & Services > Credentials > Create OAuth client ID,
   type *Web application*, authorized redirect URI `https://<ref>.supabase.co/auth/v1/callback`.
   Paste its client ID and secret into Supabase: Authentication > Sign In / Providers > Google.
3. **Redirect URLs** in Supabase: Authentication > URL Configuration > add `pokemonqr://**`
   (and `exp://**` while developing).
4. `cp .env.example .env` and fill in the project URL and publishable (anon) key.
5. **Expo account** at https://expo.dev, then `npx eas-cli@latest login` and `npx eas-cli@latest init`.
   Add the two `EXPO_PUBLIC_SUPABASE_*` values as EAS environment variables for the build profiles.

Sign-in uses Supabase's browser OAuth flow, so no Android signing-key SHA-1 has to be registered.

## Everyday commands

```
npm install
npx expo start                 # dev server (use a development build, not Expo Go, for RTL reloads)
npm run typecheck
npx expo lint
npm run test:db                # migrations + SQL tests on a throwaway local Postgres
npm run build:apk              # installable APK via EAS (preview profile)
npx eas-cli@latest build --platform android --profile development   # dev client APK
```

## Open decisions

Rarity values in the catalog are a **draft** (`rarityIsDraft: true`), rule: legendary birds + Mewtwo + Mew are
legendary; starters' final forms, Gyarados, Lapras, Ditto, Chansey, Aerodactyl, Snorlax, Dragonite are very rare;
otherwise evolution stage 1 / 2 / 3 = common / uncommon / rare, and single-stage species are rare.
See the plan doc for the full list of open decisions.

## Assets

No Pokémon artwork is included yet. Asset sourcing and licensing are an open decision.
