# PropReel: real-estate ad video generator (MVP)

Turns project details and photos into a ~60s ad video: an LLM writes the story as structured JSON,
and a Remotion template renders it with the real project media.

```
backend/    Express 5 + Prisma 7 (Postgres) API and BullMQ worker, module-based
renderer/   Remotion video templates + shared zod schema (scene/script/props contract)
frontend/   Next.js 16 dashboard, onboarding and scene editor with live Remotion preview
mcp/        (next phase) MCP server: tools over the API for agents
infra/      Dockerfiles + production compose
docs/       Architecture notes
```

## Run locally

Requirements: Node 22+, Docker.

```bash
npm install                                # all workspaces; generates Prisma client
cp backend/.env.example backend/.env       # edit secrets
npm run db:up -w backend                   # Postgres :5440, Redis :6390
cd backend && npx prisma migrate dev && npx prisma db seed && cd ..
npm run dev:api                            # http://localhost:4000
npm run dev:worker                         # in a second terminal
cp frontend/.env.example frontend/.env.local
npm run dev:web                            # http://localhost:3000
npm run studio                             # optional: Remotion Studio to design templates
```

The seed creates the templates, five built-in starter music tracks and a demo account (credentials in
`backend/prisma/raw/seed-data.json`).

### Music

- **Built-in starter tracks** (one per mood: luxury, upbeat, calm, family, corporate) are generated in code by `backend/prisma/music-synth.ts` during seeding, so no licensed audio is needed to get going. They are simple placeholders; add licensed tracks to `seed-data.json` under `music` (`{ title, mood, file, bpm?, credit }`, files relative to `prisma/raw`) or let users upload their own on the Music page.
- **Per video:** `auto` picks a track matching the script's mood (the org's own tracks first, then built-ins), always the same track for the same video, so the preview and every re-render match. `track` uses a chosen track; `none` renders without music.
- Music fades in, sits lower whenever there is narration, and fades out over the last 1.5 seconds.

### Creating a video

Use the step-by-step flow at `/dashboard/create` (Project, Content, Style, Audio, Branding, Review). The story can come from the project details, the user's own text (used **exactly** or **adapted** by the AI) or their own video clips in order (trimmed, with or without their sound). Pick several templates to get one video per template from the same inputs (grouped by `batchId`, shown as "Other versions" on the video page, 1 credit per render). Voice can be AI, none or an uploaded **own recording**; captions can be burned in on any template; branding can use the brand kit or per-video colours, font and logo. Clips and recordings are probed on upload (duration, has sound) and transcribed in the background for captions. Details: [docs/video-creation.md](docs/video-creation.md).

### Frontend

- The browser only talks to the Next.js app. `/api/backend/*` proxies to the API and adds the JWT from an httpOnly cookie, so the token never reaches client JS. `proxy.ts` redirects signed-out users to `/login`.
- Pages: `/login`, `/onboarding` (project, photos, brand), `/dashboard` (overview, projects, videos, templates, music, brand kit, credits) and the full-screen editor at `/dashboard/videos/:id/edit`.
- The editor preview uses `@remotion/player` with the same template component and `scriptToProps` mapping the worker renders with, so the preview matches the final MP4, music included (voiceover is added at render time).

## Providers (backend/.env)

| Var | Values | Notes |
|---|---|---|
| `LLM_PROVIDER` | `mock` \| `ollama` \| `anthropic` | `mock` builds a script from project facts with no API calls. `ollama` is free: a local model via [Ollama](https://ollama.com) (`OLLAMA_URL`, `OLLAMA_MODEL`, default `gemma4:e4b`, about 12s per script on a 6 GB GPU once loaded). Scripts are checked before use: any number not in the project details (a wrong price, size or date) or an amount spelled out in words is rejected and retried, and after 3 failed tries the `mock` script is used (unless the video has user-written text). Compare models with `OLLAMA_MODEL=<model> npm run llm:smoke -w backend -- <template-key>`. `anthropic` uses `LLM_MODEL` (default `claude-opus-5-5`) with structured outputs. Auth: `ant auth login` or `ANTHROPIC_API_KEY`. |
| `TTS_PROVIDER` | `none` \| `dev` \| `kokoro` \| `google` \| `elevenlabs` | `dev` writes one beep per word (no key) to test timing. `kokoro` runs the open Kokoro-82M model locally on CPU: free, no key, English only (American/British accents; voices `KOKORO_VOICE_FEMALE` / `_MALE`, default `af_heart` / `am_michael`). The model (~90 MB) downloads from Hugging Face on first use. Other languages go to Google when `GOOGLE_TTS_API_KEY` is set and fail with a clear error otherwise. `google` uses `GOOGLE_TTS_API_KEY` and covers en-IN plus Hindi, Marathi, Tamil, Telugu, Kannada, Gujarati, Bengali and Malayalam. `elevenlabs` uses `ELEVENLABS_API_KEY` with `ELEVENLABS_VOICE_FEMALE` / `_MALE`. Clips are cached by text, language, provider and voice, so unchanged scenes are not re-synthesized. Test with `npm run tts:smoke -w backend -- hi male`. |
| `STT_PROVIDER` | `none` \| `dev` \| `elevenlabs` | Speech-to-text for uploaded clips and recordings (word timestamps for captions). `dev` returns a fixed sample sentence (no key). `elevenlabs` uses `ELEVENLABS_API_KEY` with `ELEVENLABS_STT_MODEL` (default `scribe_v2`). With `none`, uploads work but are not transcribed. |
| `FFPROBE_PATH` | path | Optional ffprobe used to read duration / dimensions / audio track of uploads; defaults to the one bundled with Remotion, then `PATH`. |
| `STORAGE_DRIVER` | `local` \| `s3` | `local` writes to `backend/storage` and serves `/files`. `s3` works with Cloudflare R2. |
| `BROWSER_EXECUTABLE` | path | Optional Chrome Headless Shell path (Windows long-path workaround, custom images). |

## Pipeline

```
upload clip/audio ─► probe (duration, has sound) ─► analyze-asset (speech-to-text, if it has sound)
POST /videos ─► one Video per template (shared batchId)
             ─► generate-script (waits for pending transcripts; LLM → ScriptSchema → normalize to template slots → ScriptVersion)
                 └─(autoRender or POST /videos/:id/renders: charge credits)
              ─► generate-voiceover (TTS per scene, cached by text hash)
              ─► render-video (build VideoProps → Remotion → MP4 → storage → READY)
Failure after retries → job FAILED, credits refunded.
```

Editing a script (`PUT /videos/:id/script`) saves a new version; re-rendering it costs no LLM call.

## API (prefix `/api/v1`, Bearer JWT)

| Method | Path | |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Register creates org + free credits |
| GET | `/auth/me` | |
| GET/PATCH | `/orgs/me`, PATCH `/orgs/me/brand-kit` | Colors, font, logo asset |
| CRUD | `/projects` | Property details (configs, price, amenities, USPs, nearby, RERA…) |
| GET/POST | `/projects/:projectId/assets` | Multipart `files[]` (images, MP4/MOV/WebM clips, MP3/M4A/WAV/OGG audio), `tags` (e.g. `exterior,pool`), `type?` (`IMAGE` \| `VIDEO` \| `LOGO` \| `AUDIO`, default from MIME), `language?` (speech hint). Clips/audio get `durationSec`, `hasAudio`, `transcriptStatus` |
| POST | `/projects/:projectId/assets/:assetId/transcribe` | `{ language? }` re-runs speech-to-text (e.g. after `failed`) |
| PATCH/DELETE | `/projects/:projectId/assets/:assetId` | |
| GET | `/templates`, `/templates/:id` | |
| GET | `/videos` | `?projectId=`, `?batchId=` (videos created together from several templates) |
| POST | `/videos` | `{ projectId, templateIds[] (1-4; or templateId), ratio, language, tone?, prompt?, inputMode? ("details" \| "text" \| "clips"), inputText?, textMode? ("exact" \| "adapt"), clipPlan? [{ assetId, startSec, endSec, keepAudio }], mediaIds?, voice? ("female" \| "male" \| "none" \| "recording"), narrationAssetId?, musicMode?, musicTrackId?, captions?, brandOverride? { primaryColor?, accentColor?, textColor?, fontFamily?, logoAssetId? }, autoRender? }`. One video per template, sharing a `batchId` |
| PATCH | `/videos/:id` | `{ templateId?, voice?, narrationAssetId?, ratio?, musicMode? ("auto" \| "track" \| "none"), musicTrackId?, captions?, brandOverride? (null resets to the brand kit) }` |
| GET/DELETE | `/videos/:id` | Includes latest script and recent renders |
| GET/PUT | `/videos/:id/script` | PUT body = `Script` (see `renderer/src/schema.ts`) |
| GET | `/videos/:id/script/versions` | |
| POST | `/videos/:id/script/regenerate` | `{ prompt?, tone? }` |
| GET/POST | `/videos/:id/renders` | POST charges `CREDITS_PER_RENDER` |
| GET | `/renders/:renderId` | Status + progress |
| GET | `/credits` | |
| GET/POST | `/music` | Built-in + your tracks (`?mood=`). POST multipart `file`, `title`, `mood`, `bpm?`, `credit?`, `durationSec?` |
| PATCH/DELETE | `/music/:trackId` | Your own tracks only |
| GET | `/internal/queue` | `x-internal-key` header |

## Templates

| Key | Style | Length |
|---|---|---|
| `signature` | Elegant serif, slow Ken Burns, crossfades | 45-65s |
| `pulse` | Reels style: punch-zoom cuts, bold type, highlighted keyword, word-by-word captions | 22-38s |
| `atelier` | Editorial luxury: framed photos, wipe reveals, thin serif, chapter numerals | 42-60s |
| `top-reasons` | Listicle countdown with numbered swipe-in cards and a story-style progress bar | 30-48s |
| `offer` | Performance ad leading with price and offer: ticker tape, starburst price badge, pulsing call button | 20-34s |
| `location-map` | Animated city map with a pin and routes to landmarks with travel times | 30-45s |
| `spec-sheet` | Light, data-led fact sheet with count-up figures, travel-time bars and checklists | 28-42s |
| `mosaic` | Magazine-style photo collages with tiles sliding in from every side | 30-45s |

Each template's `slots.json` sets the scene list and timing, plus a `style` block: `brief` is sent to the LLM so the copy matches the template's voice, and `copy` picks the offline mock writer's style. Switching a video's template (`PATCH /videos/:id { templateId }`) refits the current script to the new slots, or writes a new one if a required scene is missing.

### Adding a template

1. Create `renderer/src/templates/<key>/<Name>.tsx` using `components/Timeline` (scene timing, narration, music ducking) and optionally `components/Captions`, plus a `slots.json` with a `style` block.
2. Register it in `renderer/src/templates/index.ts` (Remotion Studio and the app both read it from there).
3. Add it to `backend/prisma/raw/seed-data.json` and run `npx prisma db seed`.
4. Check it with stills from `renderer/`: `node scripts/stills.mjs <props.json> <outDir> <CompositionId>:<frame,frame>` (set `RATIOS=9:16,1:1,16:9` to render every format).

## Licensing note

Remotion requires a paid company license above a team-size threshold. Check remotion.pro before going to production.
