# Video creation: inputs, clips, captions and the step-by-step flow

## What a user can bring

| Input | How it is used |
|---|---|
| Project details | Facts for the AI story (as before). |
| Images | Selected per video; the script assigns them to scenes. |
| Video clips | Each clip can be trimmed (start/end) and set to **keep its sound** or **mute**. In "clips" mode the clips become the scenes, in order. |
| Clips with speech | Transcribed with ElevenLabs Scribe (word timestamps). If the clip keeps its sound, its words become synced captions and no AI voiceover is added for that scene. |
| Own script / story | **Exact**: the user's words are the voiceover, only split into scenes. **Adapt**: the text is a brief the AI rewrites to fit the template. |
| Templates | One or more. Each selected template creates its own video (same inputs, grouped by `batchId`), 1 credit per render. |
| Voice | AI female / male, none, or **own recording** (an uploaded audio file, or the sound of an uploaded clip, played across the video; captions from its transcript). Changeable later on the video page. |
| Music | Auto by mood, a library track, an uploaded track (added to the library), or none. |
| Captions | Burned-in word-by-word captions on any template (Pulse always shows them). |
| Branding | Org brand kit, or per-video overrides: colours, font, logo (`PATCH /videos/:id { brandOverride: null }` resets to the kit). |

## Data model

- `Asset`: `durationSec`, `hasAudio`, `width`, `height`, `transcript` (`{ language, text, words: [{ text, start, end }] }`), `transcriptStatus` (`none` | `pending` | `done` | `failed`).
- `Video`: `batchId`, `inputMode` (`details` | `text` | `clips`), `inputText`, `textMode` (`exact` | `adapt`), `clipPlan` (`[{ assetId, startSec, endSec, keepAudio }]`), `mediaIds`, `captions`, `brandOverride`, `narrationAssetId` (with `voice = "recording"`).
- Script scenes (shared schema) gain an optional `clip: { assetId, startSec, endSec, keepAudio }`. Clip scenes may run up to 30 s.

## Pipeline

```
upload clip/audio ─► metadata (duration, has audio) at upload
                  └► analyze-asset job: Scribe transcript (if it has audio)
POST /videos { templateIds[] … } ─► one Video per template (shared batchId)
  generate-script: waits for pending transcripts, then
    details  → AI story from project facts (as before)
    text     → exact: verbatim split / adapt: AI rewrite
    clips    → one scene per clip in order + end card; AI writes overlays (and voiceover for muted clips)
  render: AI voiceover only for scenes without kept clip audio (or none with an own recording)
```

`scriptToProps` resolves clips to trimmed video media, turns transcript words into per-scene caption timings, and stretches scenes to fit an own recording.

## Step-by-step creation (`/dashboard/create`)

1. **Project**: pick or create.
2. **Content**: story source (details / my text / my clips) and which images and clips to use; clip trimming, keep-sound toggles and transcripts.
3. **Style**: one or more templates, format, language, tone.
4. **Audio**: voice (AI / none / own recording), music, captions.
5. **Branding**: brand kit or custom colours, font and logo for this video.
6. **Review**: summary and credit estimate, then generate.

## After creation (`/dashboard/videos/:id`)

The video page can still change template, format, music, voice (including picking a different own recording), captions on/off and branding (brand kit or custom); each change PATCHes the video and refreshes the live preview. An **Input** card shows the story source (details, own text exact/adapt, or the clip list with trims and sound on/off), and **Other versions** lists the sibling videos of the same batch so the same story can be compared across templates. Own recordings are not played in the live preview; they are mixed in at render time.
