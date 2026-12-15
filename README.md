# ATELIER · private studio

Run with Node 24 and Python 3. Run npm test, npm run build, then npm start. Visit http://127.0.0.1:4173. Local mode uses a temporary in-memory project store and a single development identity. Never expose this development server to the network.

The hosted Worker uses the Sites authentication boundary and PROJECTS R2 binding. Do not trust the identity header on other deployments. Put verified authentication in front of all routes before moving this worker. The standalone ZIP contains a placeholder site ID. Keep access private.

## Editor
Use Auto edit to apply style and timing proposals, inspect a reference clip, ingest exported asset folders, search skill metadata or transfer a primary 24 fps cut list. Local commands are keyword rules. Opening-frame selection uses exposure and visual contrast. It does not understand dialogue. Reference matching samples 72 frames and can mistake motion for cuts. Audio cues are synthesized. UHD WebM is real time and can drop frames. Keep original footage.

Cloud snapshots include linked assets up to 90 MB each. Each snapshot uploads fresh copies. Restoring creates local copies. No automatic deletion, quota enforcement, collaborative editing or production retention policy. Do not store sensitive customer footage during the pilot.

## Optional server settings
Use private server secrets only. OPENAI_API_KEY enables brief translation and still image generation. TEXT_MODEL and IMAGE_MODEL override model names. STRIPE_SECRET and STRIPE_PRICE enable checkout and the Stripe portal. Use test mode only. The return flow queries checkout ownership and subscription status. Signed webhook reconciliation, duplicate checkout protection, plan enforcement and production tax handling remain outstanding.

RENDER_URL must be an HTTPS endpoint ending in /encode. RENDER_SECRET must match the GPU container. Use a sandboxed single-job NVIDIA host with NVENC drivers and bounded ingress. ENCODER=libx264 is the CPU fallback for local tests. This server transcodes recorded WebM, and cannot restore dropped frames. Set storage lifecycle rules for staging objects before enabling it.

Use + Layer to add independent silent looping footage. Toggle Y spin projects a flat textured plane through a perspective camera. The 60-second option distributes 1440 frames without lengthening video sources beyond their handles. Processing time depends on decode speed.

## Integration boundaries
web/sources.json pins 33 repositories. web/restore.py recreates them under web/repos. To rebuild the catalog run python scripts/index-skills.py web/repos. Do not install or execute unreviewed third-party code. Categories are inferred from file paths and leading content. Presets are local approximations. The Auto-Editor JSON v3 adapter covers contiguous normal-speed primary cuts with matching filenames. Its round trip was tested internally. No upstream binary compatibility certification.

Tests cover basic authorization, storage separation with a test double, disabled service behavior, billing ownership with a mock response, import validation, curves, reference statistics and command parsing. No full penetration, load, live payment or external inference test has been completed.

### Music sync
Add a soundtrack, then select Auto edit and Align cuts to music accents. Review the proposed lengths before applying. The local detector uses energy rises on the first audio channel, including repeated music loops. It can mistake speech for percussion. It moves internal cuts by at most eight frames each while preserving total duration and source limits. Independent layer positions stay fixed. Use a track up to five minutes and 24 MB.

### Shot workflows
Auto edit → Run sequence accepts a JSON array or a Markdown fenced JSON array. Example `[{"seconds":1,"Push":8},{"seconds":3,"look":"Amber"}]`. Steps repeat in order. Review and apply as one undoable change. With OPENAI_API_KEY the planner sends the brief, media types and durations for up to 100 scenes. Model output passes the same local validator. It cannot execute shell instructions or interpret arbitrary repository skills.

Match video can repeat ordered grades and lengths for up to 100 completed shot intervals detected in 180 samples over the first minute. The final incomplete interval is omitted. Dust is a projected particle overlay.

### Service boundaries
VIDEO_URL must be a trusted HTTPS POST endpoint accepting JSON prompt and seconds (4), with bearer VIDEO_SECRET. Return video/mp4 with Content-Length up to 50 MB within 90 seconds. This adapter requires an external video model. RENDER_URL is a separate transcode service.
REQUIRE_SUBSCRIPTION=1 gates direct, broll, video and render against the current Stripe customer, price and active/trialing state on each request. Leave disabled for private local testing. Checkout return registration still requires the billing screen. Before commercial launch add webhook reconciliation, provider quotas, job retries, abuse monitoring, deletion and recovery checks, and independent review. Never expose the development server as an authenticated deployment.

### ChatGPT connection
Auto edit → ChatGPT → Create code. Keep the dialog open and use the generated prompt with your private ATELIER plugin in ChatGPT. Load draft and review in the editor. Codes expire after one hour. Only shot types, durations and recipe settings are stored for this workflow. Expiration blocks access but does not purge records. The ChatGPT plugin and server-side OpenAI API are independent. The optional API planner defaults to gpt-5.4-mini via TEXT_MODEL and requires OPENAI_API_KEY.

### Multiple text models
Use Auto edit or Run sequence to choose a configured planner. Each server-side MODELS value is a comma-separated allowlist of exact provider model IDs. The editor sends a brief and, for sequences, shot types and durations only. No automatic cross-provider retries. The older ChatGPT plugin remains separate.

| Route | Secret | Model list |
|---|---|---|
| OpenAI Responses | OPENAI_API_KEY | OPENAI_MODELS or TEXT_MODEL |
| Claude compatibility | ANTHROPIC_API_KEY | ANTHROPIC_MODELS |
| Gemini compatibility | GEMINI_API_KEY | GEMINI_MODELS |
| OpenRouter | OPENROUTER_API_KEY | OPENROUTER_MODELS |
| Trusted HTTPS gateway | LLM_API_KEY | LLM_MODELS |

For the last route configure LLM_CHAT_URL as a full HTTPS Chat Completions endpoint. Choose models supporting system and user messages, max_tokens and JSON text output. Availability and cost depend on provider access. Store credentials in hosting secrets only. Image and video providers are independent.

Without API credentials open Auto edit → Run sequence → Prepare prompt for any LLM. Review the prompt before sharing, paste the returned JSON array into the recipe field, then review and apply. Arrays shorter than the timeline repeat by design. Keep each request to 100 shots or fewer.

### Model studio
Open Auto edit → Model studio. A and B default to offline rules so the first run is free. Choose two configured routes or enter a personal key per slot. Personal keys travel through the application server to fixed provider endpoints and are cleared from the fields on submission. Do not use keys on an untrusted deployment. The editor never saves keys to the project. The workspace subscription gate still applies.

* Auto chooses B for longer briefs, narrative keywords or more than 12 shots. It uses A otherwise. This is a heuristic, not a quality measurement.
* Cost optimizer chooses the lower manually entered blended USD rate per million tokens. Estimated tokens per call are 250 + brief characters / 3 + 65 per shot. No spend cap is enforced. Local rules cost zero.
* Team asks A for timing and B for grading. B overrides only supplied colour and overlay fields. Compare retains both drafts. Both modes may issue two paid requests. Review the effective clip durations before applying. Video footage stays in the editor.
* Local Ollama requires a running loopback Ollama server with an installed chat model. From the source directory run npm run build then OLLAMA_MODELS=your-installed-model npm start (PowerShell uses $env:OLLAMA_MODELS="your-installed-model" before npm start). Open http://127.0.0.1:4173 and select the Ollama route. Use comma-separated names for multiple models. The local server is for single-user development only.

### Creative tools alpha
Open Auto edit → Creative tools. All local analysis runs on the current browser. Keep originals. Use Cloud to save a media snapshot before substantial changes.

* Director mode samples eight frames per imported shot and ranks visual detail, contrast and brightness. Disable reordering for interviews. A cutaway uses an unused local asset on alternating scenes, without semantic matching. Analysis time excludes decoding on import and export. Variations randomize duration and trim choices. No fixed speed guarantee.
* Split scenes samples six times a second, up to 120 seconds of the selected trim. It estimates cuts from frame differences. It cannot recover original typography, audio stems, effects or layers from a flattened movie. Pause removal decodes local media up to 90 MB and five minutes, preserves short gaps and pads retained sound. Review for soft voices. Transcript cuts accepts an array like [{"word":"um","start":1.2,"end":1.5}] using original source seconds. Independent layers and notes remain at absolute timeline positions after cuts.
* Style DNA saves shot timing and grade estimates. Counts of small shifts measure frame motion, including subject movement. Edit DNA captures supported recipe fields and clamps durations to 0.25–60 seconds. Profiles and references share the last 20 slots. Suggest from saved edits uses median numerical settings and frequent choices, optionally filtered by exact client name. No model training. Up to ten local versions reference the original browser media. They are not media backups.
* Review notes supports JSON exchange between matching cuts. The duration check cannot distinguish different edits of identical length. Workspace label changes the local header. Neither feature changes site permissions. Quality inspector flags media, timing and unresolved feedback. Repair is limited to valid source and unlocked layer ranges.
* Add a layer for an adjustment with animated opacity. Drag the two handles on Bézier layers. Media layers support oval masks and green suppression, with a 1280px processing limit on keyed textures. Video overlays support a linear speed ramp. Track highlights follows a luminance centroid inside a single shot, not a semantic object. Undo is available.
* Authenticated same-origin POST /api/v1/recipes/validate accepts {"steps":[{"look":"Amber","seconds":2}]} and the X-Studio header with value 1. Returns validated fields for up to 100 shots. This is a private endpoint, not a third-party token API.

## Production tools preview
Use Auto edit → Production tools. External integrations are optional and inactive unless provisioned. Keep this deployment private. The generated source archive is served to site viewers.

### Media and AI
Vision director sends up to 12 JPEG samples (one 384×216 midpoint per scene) and a brief to OpenAI Responses. A configured OPENAI_API_KEY and image-capable VISION_MODEL are required. The proposed permutation, durations and grading are validated before review. Audio, motion between samples and emotional intent are not analyzed by that model. Reference titles sends eight frames from the first ten seconds and estimates a single heading on the selected scene. Only Arial, Georgia and monospace are supported. Use your own title and review the estimated keyframes.

Run web/Atelier.jsx inside After Effects on an opened and licensed composition. Save JSON and import via the bridge. The exporter samples enabled, unparented 2D text layers at 24 fps, approximates font families and scale, and uses initial wording and colour. Alignment, anchors, multiline layout and expressions can differ. Render plugins, footage and nested compositions in the authoring app. The bridge does not parse native projects. The importer bounds transforms and rejects layers beyond the timeline. The exporter has not been run in Adobe software.

### Sharing and developer access
Recipe exchange is a free, site-wide gallery for authenticated viewers. Use only non-confidential recipe names and settings. Live recipe rooms use a random room code plus site access. Holders can review and replace a recipe for 24 hours. Polling is every four seconds and stale writes fail with HTTP 409. Review before applying locally. This does not synchronize source media, simultaneous timeline edits or comments. Expiry blocks access but does not delete stored records. Keep site access restricted until moderation and retention controls are implemented.

Custom rules run a bounded JSON language. Each scene must match at least one rule. No shell commands, package installation or user JavaScript. To compile from a trusted backend use POST /api/v1/developer/compile with Content-Length, Authorization Bearer and a deployment-specific DEVELOPER_TOKEN of at least 32 random characters. Site-level access checks still apply. Do not distribute the operator token to customers. Example body

    {"version":1,"shots":["still","video"],"rules":[{"when":"all","set":{"look":"Amber"}},{"when":"video","set":{"Push":5}}]}

The returned steps are compatible with Run sequence. Authenticated same-origin UI endpoints use POST, X-Studio set to 1 and JSON. The following are private endpoints.

| Path | Operation |
| --- | --- |
| /api/v1/plugins/run | Same compile contract with studio session |
| /api/v1/exchange | catalog, publish, load, create, read or push via op |
| /api/v1/brand | Read with {} or save with action, name and color |
| /api/v1/credits | Current metered subscription allowance |
| /api/vision | JPEG samples, prompt and optional reference flag |
| /api/render | Request a background job with media and background true or retrieve with job |

### Billing and encoding
PLAN_CREDITS is an optional positive integer enabling Stripe subscription checks and one debit per attempted model or encoding request, including personal-key requests. A two-model run uses two attempts. A valid current Stripe customer and price are required. R2 conditional writes reserve credits by subscription period. Job polling is free. No automatic refund on provider failures. Leave this off until failure reconciliation, customer disclosures, verified webhooks, idempotent checkout and live billing tests are complete. Branding is account-level display name and accent colour, not domain provisioning.

Set RENDER_URL to an HTTPS URL ending in /encode and match RENDER_SECRET on both services. After recording WebM, choose cloud encoding and background queue. Return to Encoding jobs to retrieve the MP4. The Python service accepts 32 spool entries, single process, serial encoding, 90 MiB input. A new submission removes entries older than one day. In-flight work does not survive a process restart. Use a restricted volume, GPU-enabled FFmpeg and compatible drivers for NVENC. Browser composition still requires the tab. Test locally with python3 tests/encoding_test.py. This uses CPU H.264 only.

### Benchmark
Run node scripts/benchmark.mjs source.mp4 new-output.mp4 on material with audio. FFmpeg and FFprobe must be installed. The script analyzes up to 60 seconds using the editor's scene and pause detectors. It removes quiet intervals, applies fixed grade and gain, encodes CPU H.264/AAC and fully decodes the result. It exits nonzero for frame count mismatch or more than 45 ms difference in stream durations. It is not a lip-sync or creative quality test.

On one 37.708 s 720×1280 24 fps uploaded marketing clip the three local runs produced 725 frames, six retained ranges and a 30.167 s video. Audio length was 30.208 s. Times are in seconds.

| Run | Analysis | Through encode | Through decode check |
|---|---:|---:|---:|
| 1 | 3.829 | 12.810 | 14.137 |
| 2 | 1.867 | 10.014 | 12.254 |
| 3 | 2.366 | 8.782 | 10.019 |

The input and output videos are excluded from source control. No network time, model calls, manual review or cloud rendering are included. Repeat on representative footage before making a one-minute promise.

### Defensive review and release blockers
The regression suite covers strict recipe fields, invalid and duplicate vision orders, cross-user job and project isolation, branding isolation, stale revision rejection, credential routing, API token rejection and concurrent credit use. Provider responses and storage conditions are simulated in these tests. It does not establish production security. Before opening access, add per-tenant quotas, retention and revoke controls, isolate the source archive, authenticate service ingress, sandbox media decoding, test backup recovery, rotate operator credentials, and commission an independent review. No public access change is part of this release.

### Shared team timeline
Use Team in the header. Create a room on the current cut and privately share its code with a colleague who already has site access. The colleague imports the same source files in the same order, enters the code, reviews differences, then chooses Apply locally & join. A code alone does not grant site access. Joining adopts the room values, so save a local version before joining if necessary.

The foreground editor checks the revision every four seconds. Use Review & sync to merge shared titles, durations, source offsets, clip volume, effects, grades and scene transitions. Each field is compared to the last synchronized version. Simultaneous changes to the same field require a choice. Concurrent writes are conditional on the stored revision and ETag. No changes are pushed in the background. Undo affects the local timeline only.

Each room lasts 24 hours. The creator can close it early, replacing the stored edit with a closed marker. Leaving or reloading discards the local merge baseline. Expiry blocks reads but does not purge the record. The room contains title text and sampled source fingerprints (length and first/last 64 KiB, or a demo identifier), not filenames or media. These fingerprints are a mismatch check, not proof of file identity. Repeated occurrences of the same source are matched by position. Start a new room for structural changes such as adding, removing or reordering shots. Maximum 80 scenes, subject to request size. Music, independent layers, notes and project settings stay local.

## Studio expansion — review branch

Verify the target deployment before release. Run npm test, npm run build and python3 tests/encoding_test.py before release. Exercise the browser editor, actual After Effects export, Stripe test mode and a GPU host before enabling remote services.

* **Story** opens the vision planner. Each video sends a JPEG strip sampled at 12%, 50% and 88% of the trimmed scene. Stills use one frame. Pick a story arc and supply a brief. Chronological documentary preserves order. Optional beat labels appear in the preview. This does not transcribe speech.
* **Media vault** now filters by name and type. Shortcut buttons open story planning, layers, recipes and quality checks. Search updates are batched to animation frames. Green suppression reuses a canvas per keyed layer.
* **Mask animation** works on image and video overlays. Position the playhead over the unlocked layer. Drag vertices and insert points before saving the first key. Repeat at another time to interpolate the polygon. Disable Y spin when adjusting masks. Track from layer centre follows a 5×5 luminance patch on a 48×27 proxy. It replaces motion keys, may drift on cuts or occlusion and can be undone.
* **After Effects** exports enabled unparented 2D text and file-backed footage. Import assets into the media vault before opening the bridge JSON. File names must match uniquely, including extension. Normal speed only. Video overlays are silent. Native project parsing, exact anchor alignment, effects, nested compositions, time remapping and font matching remain unsupported.
* **Encoding** uses a single process and a persistent job volume. On a dedicated machine with a compatible NVIDIA runtime and a secret supplied through deployment configuration, run docker compose -f gpu/compose.yaml up --build. The local listener requires a separately managed HTTPS ingress. GET /ready requires the rendering bearer credential and performs an actual one-frame encoder check. Never expose the raw port publicly. Keep one service instance per volume. Interrupted uploads fail on restart. Fully uploaded jobs resume. Output retention and volume capacity remain operator responsibilities.
* **Billing** verifies checkout ownership, mode, customer, active/trialing status and exact price before storing a conditional binding. A prior subscription must be canceled before replacement. Duplicate checkout calls share an idempotency key within a 30-minute window. This does not replace webhook reconciliation or guarantee protection across windows. No new credentials or plan changes are included.

## Higgsfield and HyperFrames

Set HF_CREDENTIALS to the server-side Higgsfield key_id:key_secret pair and bind PROJECTS. Keep secrets out of browser code. Enable provider spending limits before use. POST /api/higgsfield with op submit, model kling or seedance, prompt (1–1200 chars), ratio 9:16 or 16:9 and boolean sound. This creates a paid five-second text-to-video job. A configured credit is debited before submission, including on upstream failure. Never automatically retry ambiguous submissions. Use op check, cancel or import with the returned job UUID. The device keeps the latest 30 IDs. No background polling. Set HF_MEDIA_HOSTS to a comma-separated list of exact trusted output CDN hosts to permit direct MP4 imports. Otherwise download and select the file manually. Provider job records require an operator retention policy.

HyperFrames writes an editable index.html and original assets to a fresh directory via the browser folder picker. Use desktop Chrome or Edge. Review all source material and audio before sharing. Render with npx hyperframes render in that folder and use Import video to append or overlay the MP4. Only primary scene boundaries, trims, source sound, simplified motion and titles transfer. Validate with your installed CLI before delivery.

## Highlights and speech

Choose Highlights to sample one imported video locally, select 1–120 seconds and apply a chronological cut. Review dialogue and independent layer timings. The command node scripts/highlights.mjs source.mp4 new-output.mp4 15 uses the same window selection with FFmpeg grayscale sampling and writes a timing JSON beside the render. Requires Node 24, ffprobe and ffmpeg. This is a CPU benchmark with a single source, not an end-to-end cloud performance guarantee.

In Voice & captions, select the source scene and import a local SRT timed against the original media, or set OPENAI_API_KEY for Whisper. POST /api/transcribe takes raw MP4/WebM video up to 24 MB. Each overlapping cue becomes a separate editable layer on each matching timeline occurrence. Review splits and repeated cues. Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID to enable POST /api/narrate with a JSON text field of up to 1000 characters. Select an authorized voice. The resulting MP3 is added to media. Both paid routes use the configured subscription and credit gates, with debit before the upstream call. Configure spend limits before enabling them.

### Dialogue safeguards

In Highlights, enable quieter cut points to search within ±12 frames of each proposed start. The browser scores 100 ms of audio on the first channel at each boundary. The CLI uses mono downmix. Optional source SRT cues prohibit boundaries inside their timestamp ranges. If no valid plan exists, change duration or pace. Silence is only a proxy for pauses. Review dialogue before publishing. Test with node scripts/highlights.mjs input.mp4 output.mp4 15 --quiet. The sidecar compares mean boundary levels in dBFS excluding source endpoints.

### Director workflow

Open Media Vault → Highlights. Select a source and target duration. The reference sampler estimates median shot duration and a repeating colour sequence from the first 30 seconds. Local brief commands affect styling. Timing comes from the pace selector or reference. Auto uses configured OpenAI vision for up to twelve shots after confirmation, otherwise local rules. Named text planners receive the brief and durations only. All styles preserve the selected ranges.

Select vault videos for silent, full-frame animated cutaways on alternate shots. The optional Higgsfield action sends a brief after paid confirmation. Check & add requires an allowed CDN host for automatic import. Otherwise download via the provided link and import through the vault. Captions use the original SRT. The optional After Effects bridge JSON uses composition-relative times starting at the opening frame. Existing independent layers stay fixed. Review the proposal before applying. Export records locally before optional cloud encoding. GPU availability depends on server configuration.

### Portable projects and service setup

Media Vault → Blender downloads a cut list and importer. Store both beside the original files and run the displayed command with Blender 4.3.2 in a fresh session. Supports constant 24 fps footage and stills. The native project carries primary edits, source sound and markers. Open Video Sequencer to edit. Set silent clips to volume zero. Independent tracks, transitions, colour and effects are excluded.

Run a local CPU benchmark with Node 24, FFmpeg, FFprobe and Blender on PATH. Use a fresh output beside the source.

    node scripts/highlights.mjs source.mp4 film.mp4 15 --quiet --reference reference.mp4 --brief "Warm highlights" --blend

The CLI derives pace and mild colour adjustments from the first 30 seconds of a reference. Local keywords include warm, cool, noir and bright. The MP4, JSON timing report, .cuts.json and .blend are separate outputs. Keep sources private. Runtime includes local analysis and file creation. Professional quality requires editorial review.

In Auto edit → Production tools → Service status, check which services have server configuration. This view does not verify provider balances or model access. To enable Veo 3.1 Fast in AI B-roll or Highlights, bind PROJECTS and set FAL_KEY. The existing POST /api/higgsfield job interface accepts model veo for an 8-second 720p job via fal. Set FAL_MEDIA_HOSTS only to approved output hostnames for direct MP4 import. Provider calls may incur fees. Check the dashboard before retrying ambiguous errors.

POST /api/v1/developer/cuts accepts the same server-only bearer token as /compile and returns a portable 24 fps cut list. Maximum 100 shots, 50 KB JSON. Filenames must be local basenames. Durations, offsets and source lengths are expressed in frames. Example body

    {"resolution":[720,1280],"shots":[{"src":"clip.mp4","offset":12,"dur":48,"frames":60,"sound":true}]}

The API checks declared source bounds without reading media or creating cloud projects.

## Story, sound and team workflow

Story cut uses the selected source and an original SRT. Local mode ranks keywords and structural clues. An optional configured planner receives the brief and timed text after confirmation. The editor preserves source order and complete cue groups within the maximum duration. This can produce a shorter cut. Check the transcript and context before use. Soundtrack settings include music ducking driven by speech caption timing, plus synthesized cut accents and transition sweeps.

Team → Auto sync is opt-in and polls every four seconds while idle. Open the same source order on both clients. Keep the 24-hour invite private. Conflicts pause automatic updates. Review them manually. Only the supported primary scene fields are shared.

Auto edit → Production tools → Custom rules accepts declarative JSON plugins. Publishing shares rules within this site. Community exchange compiles a plugin against the receiving shot types before review. New listings support creator-only removal. A site operator can set STUDIO_BRAND and STUDIO_ACCENT to manage header branding and prevent cloud overrides.

## Additional media providers and bridges

AI B-roll and Highlights accept runway (RUNWAY_API_KEY, Gen-4.5) and luma (REPLICATE_API_TOKEN, Ray 2 via a pinned Replicate model version). Both require PROJECTS. Use exact trusted CDN hosts in RUNWAY_MEDIA_HOSTS or REPLICATE_MEDIA_HOSTS for direct import. Both adapters use silent generation. Verify your account's model access and cost limits before use. The shared job endpoint is /api/higgsfield. Jobs are scoped to the signed-in account. Never place API tokens in a project or browser storage.

Production tools → Local tools downloads atelier_local.py. Its ae mode launches Adobe aerender for a trusted licensed composition and needs an installed QuickTime output module. The MOV is flattened. Use the JSX bridge for editable supported layers. The comfy mode submits a fixed graph to local ComfyUI with an installed SD 1.5 checkpoint. The sam2 mode segments a still from one positive point using a local SAM 2.1 Tiny checkpoint. Use trusted model files only. See the panel for command examples. Run python3 tests/local_test.py for offline argument and graph checks.

Blender → Opening text creates a separate Cycles scene with editable brass lettering, three lights, animated transforms and alpha over the opening three seconds. Requires Blender on the workstation. Blender with no denoising support is compatible. Keep original assets next to the project.

## Managed workspace isolation

Optional STUDIO_WORKSPACES is a JSON object keyed by an exact lowercase hostname. Use a unique id for each organization. Example for staging only

    {"studio.example.com":{"id":"agency-one","name":"Agency One","color":"#dd5848","members":["trusted-platform-user-id"]}}

Set this server-side only after attaching a domain and verifying a trusted identity gateway supplies the authenticated user header on every request including static assets. Do not expose the worker behind a proxy that accepts client-supplied identity. Unknown domains and nonmembers are denied. Managed domains use separate object prefixes, account identifiers, cloud jobs, team rooms, marketplace and scoped browser keys. Configure a separate deployment if provider secrets, Stripe accounts or compute must be independent. This does not provision DNS. Browser key separation does not encrypt a shared machine. Enabling managed mode changes storage locations and billing identities. Back up and migrate existing records before switching. Removing it restores the prior namespace.

Team owners can create, replace or revoke a viewer code. Only share the viewer code with reviewers. It grants read-only access to the cut for its remaining 24-hour lifetime. Viewers can apply an editable copy locally. Revocation stops future reads, and cannot remove earlier local copies.

## Combined Story Cut and template import

Supply an SRT or enable transcription for a source MP4/WebM up to 24 MB. Optional vision pairs the transcript with up to 12 sampled frames and validates the model's ordered choices against your duration budget. A local reference may adjust the grade. The payment confirmation covers up to two calls. Review the proposal before applying.

Production tools → AE & Lottie templates accepts simple 2D Lottie JSON compositions of up to 120 seconds and 100 layers. Match images by filename in the vault. Replace titles during review. Position, rotation, uniform scale and opacity support linear, hold and cubic Bézier timing. Separate X/Y tracks and curved 2D position paths are sampled on the 24 fps timeline with approximate path distances. For long layers the sampling stride increases to limit key counts. Nested groups with fixed translation and normal timing preserve child in/out ranges and keyframes up to eight levels deep. Spatial overshoot, original fonts, text animators, shape paths, parenting, mattes, effects, animated group transforms and embedded assets are not reproduced. No script expressions are executed. Binary AEP files still require After Effects.

Production tools → Service status → Test services checks a scoped storage listing, the encoder's authenticated one-frame check and the configured recurring price. No purchase, generation or user footage upload occurs. A successful price lookup alone does not verify the full billing lifecycle.

## UHD export

With Node 24, FFmpeg and FFprobe, run the following from this repository.

    node scripts/highlights.mjs source.mp4 draft.mp4 15 --quiet --reference style.mp4 --brief "Warm highlights" --4k

The CPU path fits the primary cut into 3840×2160 or 2160×3840 with padding as needed. It verifies the output frame count and dimensions. Upscaling does not restore lost source detail. The optional Blender manifest retains original source dimensions.

## Multi-clip reel

Choose Media Vault → Multi-clip reel after importing 2–24 videos. Order the files, choose a target of 1–120 seconds and keep at least half a second per selected source. Equal shares are redistributed when a clip runs out. The local scan ranks sampled detail, exposure and visual change. It does not understand sentence boundaries. Alternate sources or group them in source order. Optional reference video estimates pacing and colour. Apply styling locally or use a configured model after confirmation. Check individual trims and adjust start frames before replacing the primary track. Independent layers and music keep their existing timing. Undo restores the previous cut.

An offline renderer uses the same allocation and selection functions. With Node 24, FFmpeg, FFprobe and optional Blender on PATH, run

    node scripts/montage.mjs reel.mp4 15 first.mp4 second.mp4 third.mp4 --blend

Optional flags include --group, --slow, --mute, --landscape and --blend. Default output is a 720×1280 H.264 cut at 24 fps. Blender requires 24 fps sources beside the output. Files need unique names. CLI sampling uses grayscale FFmpeg thumbnails and fits footage with padding. The browser samples RGB and may select different ranges. The CLI renders primary footage only. The sidecars provide a portable cut list and runtime report. Only use new output paths.

## Finishing a cut

- In Podcast, choose 2–6 synchronized files and enter the lead-in to skip for each. Review before replacing the main track. Automatic switches compare isolated microphone levels every half second. Each cut uses that camera's sound. For identical mixes use a manual list, one switch per line, starting with e.g. `0 1` then `4.5 2`. Maximum shared duration is ten minutes.
- Story planners can suggest a visual per beat. Generate B-roll offers uncovered scenes and lets you import a rendered or local video as a timed overlay. Review the prompt and provider charges before submitting.
- Finish & reframe sets the aspect ratio and repairs editable ranges. Optional tracking follows moving detail, so inspect faces and off-center subjects. Speech captions use estimated word timing. Dialogue compression applies during browser playback and recording.
- For offline delivery run `python3 scripts/deliver.py input.mp4 masters` with FFmpeg and ffprobe installed. Use a fresh output folder. The three social versions preserve the full input with blurred padding where needed. Inspect quality.json for measured loudness, peak, durations and frame counts. This batch runs separately from browser reframing.

### AI Director

Choose AI Director in Media Vault. Select main videos in story order and assign optional B-roll. Set the duration, arc and pace, then choose Direct first cut. Review each source trim and adjust the sliders before applying. Undo restores the previous timeline.

Local selection weighs exposure, detail, motion and contrast between shots. Story labels are positional suggestions. Optional vision analyzes selected shots after confirmation. Quiet edits search half a second either side of the proposed trim when audio decodes locally. Review speech manually. B-roll uses the selected assets in order, starting at their first frame. Existing cover layers take priority. Cinema cues play at scene changes and music ducking follows existing speech captions.

Director v2 offers clean, warm, energetic and dramatic treatments. Optional SRT matching uses exact words in the brief for a single main source. It rewards complete subtitle cues and replaces quiet-point analysis. Review counts refresh when a trim moves. Exposure warnings use sampled frames only. Automatic music selection compares amplitude changes in the first minute and penalizes short tracks. It considers imported audio files up to 40 MB and ten minutes, including voice recordings. Check the chosen filename before applying. Without a usable candidate the existing soundtrack stays unchanged.

Director v3 compares Balanced, Punchy and Slow build using the selected pace or reference median. Identical source trims share one result. Scores are relative points for sampled detail, pace, adjacent similarity, exposure and subtitle coverage. Expand a result to inspect its source times. Choose a named cut and run again to override the recommendation. The report describes initial trims before manual slider edits.

Optional vision sends the selected cut only after confirmation. Its scene descriptions and suggested visual tone inform review and sound cues. Review any suggested cutaways under Generate B-roll after applying. Generation is a separate confirmed action. Local mode uses the selected mood and does not recognize objects.

### Director v4

Automatic review tries up to three trim passes and keeps only score improvements that do not raise exposure or partial-cue warnings. Optional sync moves eligible boundaries up to five frames toward detected audio attacks. It uses the first play of matched or existing music, skips subtitle-protected cuts and preserves total length. Opening titles are editable five-keyframe layers. Opt in to remember the last twelve applied settings locally. Use frequent settings recalls the most common mood, pace, arc and cut choice. Clear history removes them. Generate B-roll preselects the first uncovered visual suggestion. Review the target before importing.

Run `node scripts/montage.mjs output.mp4 15 input.mp4 --director` for an offline 15-second benchmark. The CLI samples frames, compares variants, renders the winning trims, normalizes audio and checks the encoded output. Its report includes measured peaks, loudness, black intervals of 0.4 seconds or longer and freezes of at least 1.5 seconds. Inspect flagged intervals visually. Browser layers, AI requests, music selection and network transfer are outside this benchmark.

### Director v5 and native application handoffs

Director accepts either one main video with a local SRT or a confirmed Whisper transcription. Enable speech captions to create editable layers. Trim changes remap their times. Opening Generate B-roll after applying lets you review the first uncovered prompt before any paid submission.

For licensed After Effects projects, run Atelier.jsx on the active composition for supported editable layers. Review counts of skipped layers and effects or masks requiring rendering. To retain the Adobe appearance, run QueueComposition.jsx, check the output module, other jobs and destination in Adobe, then render an H.264 MP4. In AE & Lottie templates use Append full render. This path flattens layers and depends on installed Adobe plugins and fonts. The queue logic is covered with a mock Adobe host. Verify real templates on a licensed workstation.

For animated 3D type choose Blender export, enter the title and enable Perspective camera orbit. The Python importer creates editable text, lights, animated accent curves and a moving camera. Check framing before export.

Use Service status to verify storage, the encoder and recurring price. Checkout now checks price availability before creating a session. Run the authenticated encoder integration tests with a CPU backend locally. A live NVIDIA deployment and independent audit remain separate release checks.

### Production setup and verification

- Run `node scripts/montage.mjs result.mp4 60 camera1.mp4 camera2.mp4 --director` on real rushes with at least 60 seconds combined. The CLI combines image sampling with quieter boundary selection on audio files up to 10 minutes. Use the report to compare elapsed seconds with the 60-second processing goal. Audit dialogue, intentional freezes, brand and captions separately.
- Generate B-roll can follow an approved job for up to 100 checks, six seconds apart. Keep the panel open and the target unchanged. Only explicitly configured media hosts permit automatic import. For other results download and import manually. Stopping checks does not cancel provider billing.
- The local AE command now accepts MP4 output. Install Adobe aerender with a QuickTime output module, FFmpeg and FFprobe. Use licensed templates with their linked assets and plugins installed. This conversion renders a flat movie. Keep the project for native changes.
- Blender 4.3 supports optional beveled title backing, moving camera and motion blur. Extract the complete project before opening the blend file.
- GPU Compose includes an authenticated readiness check. Run a single service process per private job volume behind HTTPS ingress. Finished or failed job files expire after 24 hours and cleanup runs every ten minutes. Test CPU locally with python3 tests/encoding_test.py. Verify NVENC on the target machine before routing customer traffic.
- Use Stripe test mode for checkout and portal validation. Live recurring price checkout stays blocked unless ACTIVATE_LIVE_BILLING=1 is explicitly configured. Enable only after merchant setup, pricing approval and end-to-end test checkout. Keep credentials in secret storage. The feature switch does not create a plan.
- Internal tests cover access checks, expiry, provider jobs, billing and media processing. An independent assessment must be scheduled separately with an authorized reviewer.

### Browser benchmark

Import source videos, run AI Director, apply the cut, then use Export and Start export. Keep the tab visible. Download benchmark JSON from the recorded draft dialog. The report measures planning and real-time WebM recording separately. It excludes import, manual review, download and subsequent cloud conversion. A 60-second WebM takes about 60 seconds to record before adding planning time. The faster offline FFmpeg benchmark measures a different workflow.

Changing source IDs, offsets or shot lengths invalidates the combined measurement. Frame rate and duration in this report are targets. Verify the saved media separately for actual frame count, sound, image quality and editorial continuity.

Choose Verify playback and audio after recording a WebM. Leave the dialog open for one full playback. Download the benchmark JSON afterwards for the playback result. Frame counts are browser playback counters including dropped frames. A warning appears if fewer than 95% of target frames are reported or if duration differs by over 0.25 seconds. For expected audio the editor checks for a non-silent decoded sample on files up to 64 MB. Unsupported codecs or larger files show unverified audio. A silent source may legitimately trigger a warning. The withinMinute field measures processing time only.

### Frame-by-frame WebM
Choose Export → Frame-by-frame WebM in a WebCodecs-enabled browser. The local VP8 exporter supports up to 1,440 frames at 24 fps and 2,073,600 pixels per frame. It mixes primary clip audio, music and cinema cues into stereo Opus. Mute silent videos. Audio decoding is limited to 100 MB and five minutes per source. Use real-time export for compression or soft cues. The 60-second timeline limit does not guarantee 60-second processing.

### Automatic Director render
Import videos, open AI Director and choose the duration. Enable **Build, apply and render WebM automatically** and choose **Build reel**. This skips trim review and replaces the main track with an editable cut. Undo restores the prior timeline. B-roll generation review and automatic rendering are mutually exclusive. Local styling requires no paid model. The automatic timer measures planning through WebM assembly, excluding import, download and playback verification. Use Verify playback before downloading the benchmark JSON. A verified timing result requires exact playback frame count, zero dropped frames and no playback warnings. It does not measure editorial quality.

Enable **Trim unlocked layers** in AI Director to remove overlays outside the new cut and truncate overlapping layers. The last visible transform is sampled at the boundary. Locked layers prevent shortening. Export warnings appear in the WebM results and block verified timing. Browser smoke test with a preloaded synthetic six-second WebM produced a five-second 720p cut in 19.03 seconds with 120 playback frames, decoded audio and zero timeline warnings. This excludes file selection and is not a raw camera benchmark.

### Local transcript and benchmark
Run `node scripts/montage.mjs reel.mp4 60 source.mp4 --director --srt=source.srt "--brief=garden balcony"` to rank cuts by visual quality and subtitle matches. One video only for SRT. Subtitle boundaries take priority over quiet audio cuts. Check partial dialogue manually. Matching captions are exported to reel.mp4.srt as a separate file. WebM inputs can use container duration when stream duration is absent.

Run `ATELIER_BENCH=1 node --test tests/director-benchmark.mjs` with FFmpeg and FFprobe installed. This generates a synthetic motion pattern and tone. The timer includes analysis, MP4 encoding and output scans. It excludes source generation and manual review. A timing pass alone does not certify creative quality or camera performance.

### Editable template bridge
In After Effects, open a licensed composition and run the current Atelier.jsx. The bridge samples centered transforms through 2D parent chains up to 32 nodes at 24 fps. Changes to text, font, size or fill produce separate editable segments. Import matching footage first and review JSON in AE & Lottie templates. Lottie text changes are also split. Export limits are 120 seconds per layer, 100 segments and 4 MB. Long tracks split at 1,500 keys. Check skipped layers, font substitution, off-canvas positions, rotations beyond ±180 degrees and editor scale limits. Use the flattened Adobe render route for unsupported effects, mirrored or nonuniform transforms, 3D and precompositions. The exporter is tested against simulated Adobe objects. Native Adobe runtime verification is pending.

### Reference timing, UHD and queue monitoring
In AI Director choose one main video, attach a reference and select **Reference rhythm** under First cut. The editor cycles through detected shot lengths and corresponding grades, scores local source windows, and fits the target duration. It requires two detected cuts and ignores music onset sync for this variant. Review speech boundaries and transitions before publishing.

For local UHD use `node scripts/montage.mjs output.mp4 15 source.mp4 --director --uhd --landscape`. Remove --landscape for portrait. The MP4 is 3840 × 2160 or 2160 × 3840 at 24 fps with aspect-preserving padding. Lower-resolution sources are scaled. This flag applies to the local CLI.

Production tools → Encoding jobs checks job state every 15 seconds while open. Deploy the updated encoder service alongside the worker. Its authenticated /jobs/{job}/status endpoint returns queued, encoding, ready or failed without transferring video. The worker checks job ownership first. A missing job or old encoder can show expired or unavailable. Manual download remains available. Status requests do not consume render credits.

### Blender shot titles
Open Blender in ATELIER and enable scene titles to convert up to 32 titles into separate Cycles scenes. Director beat labels are optional and only appear when the beat changes on an untitled shot. Titles start at shot boundaries, last up to three seconds and require 12 frames or more. Opening text takes precedence over titles starting in its first three seconds. Each scene has its own editable lettering, lights and camera. Orbit and backing options apply to every scene. The original timeline, shot markers and source audio remain in the Blender sequencer. Install an appropriate font in Blender for scripts its default font cannot render.

### Local B-roll placement
In AI Director, mark imported videos as B-roll. Edit the filename-derived tags using words from dialogue or scene descriptions. Tags stay local. Matching uses shared words in timed subtitles, shot descriptions and the brief. It does not translate or identify objects. The editor samples up to 24 frames per B-roll source to choose an in-point using exposure and detail. Unmatched footage fills remaining slots by spacing. Existing cover layers block overlapping slots. Review shows the chosen file, reason and source offset. Changing a main trim recomputes placement before applying. Use the video layer inspector to adjust Source in afterwards.

### Optional visual B-roll tags
In AI Director, mark 1–12 selected videos as B-roll. Choose Suggest B-roll tags and approve the paid vision request. The browser assembles three sampled frames per clip into one JPEG strip. The tagging request excludes filenames, audio, existing tags and the editing brief. OpenAI returns suggested English and Hindi keywords. Review the editable fields before building a cut. Local matching works without vision. Sampling can miss short events. A server-side OpenAI key is required for suggestions.

### Local cutaways from unused footage
In AI Director enable **Fill gaps with unused main footage**. This opt-in pass looks for unused portions of the same source, ranks sampled windows by exposure, visual detail and shared subtitle terms, and places up to 12 muted, editable overlays. Shots with existing coverage are left alone. No external generation call is made by this feature. Review the inserts before sharing, particularly when the source already contains titles or dialogue.

Local CLI example: `node scripts/montage.mjs reel.mp4 12 source.mp4 --director --slow --cutaways --blend`. Blender requires 24 fps originals in the output folder. The CLI uses hard picture cuts and keeps narration on its own audio track. Use the updated Blender importer for these manifests. The browser's primary-only cut list importer does not reconstruct separate audio edits.

### B-roll without a connected provider
Open AI B-roll → Offline B-roll after building a cut with eligible uncovered shots. Download the JSON sheet and review the prompts, which can include scene descriptions or title text. No images or audio are embedded. Create or source matching MP4s in a tool of your choice. Keep the suggested filenames, use the requested minimum durations and import up to 24 files per batch. Filenames are tied to the project title, aspect ratio and cut details. Download a new list after changing the cut. The editor adds muted editable video layers in timeline order and preserves the main narration. Undo removes the batch together. A failed import can leave media in the vault without applying any layers.

### Recover a submitted video job
After the server has saved the job, reopen AI B-roll and choose Load account jobs. Select a job, choose Restore original scene and refresh status. This does not submit another generation. Scene restoration requires the same project title, aspect ratio, source file metadata, trims and eligible slot. A SHA-256 digest and scene number are saved with the job. This is a consistency check, not a hash of video bytes. Previous jobs without a scene binding require manual placement. The history endpoint lists only the account's stored job IDs and display metadata, with up to 50 jobs per page. Provider output links may expire.

### Director export review

With subtitle or transcription timings and automatic corrections enabled, Director can shift a continuous run of shots by up to 12 frames to avoid splitting a cue. It preserves shot lengths and complete cues within the run. Trim sliders refresh the checks. Timeline, exposure and unresolved cue warnings pause automatic export for manual review. Missing sources and invalid source ranges require fixing before applying. Without timing data, speech is unchecked. Always listen to the cut before release.

### Render and billing checks

In Blender export, enable Rack focus with an opening title or shot titles. It enables the perspective orbit, animates focus toward the lettering and adds a moving cool edge light. Use Blender 4.3 and the matching exporter script.

The encoder checks the last video presentation timestamp, frame rate, dimensions, video codec, audio stream count and AAC sample rate before delivering MP4. Run python3 tests/encoding_test.py on a CPU host for queue integration checks. Redeploy the separate encoder container to apply changes there.

Billing redirects accept standard HTTPS checkout.stripe.com and billing.stripe.com destinations only. Custom billing domains need explicit support. No live activation is implied by passing mocked tests.

### Editable After Effects precompositions

Run the latest Atelier.jsx in After Effects on a licensed composition. The exporter visits normal-speed 2D precomps up to eight levels deep and 1,000 layer visits. It clips child ranges to visible parent intervals and samples nested position, uniform scale, rotation and opacity at 24 fps. Reused compositions become separate editable layers. Import uniquely named footage before loading the JSON. The existing 100 output layer and 4 MB limits still apply.

Use the full Adobe render for exact precomp edge clipping, overlapping translucent groups, mattes, effects and plugin output. Group opacity is approximated per child. Collapsed, time-remapped and stretched precomps are skipped. The web editor does not parse binary AEP files.

### 3D lettering and shadows

In Blender export, choose brass, silver or a custom sRGB brand colour for opening and shot titles. Lighting affects the final colour. Optional Cycles shadows fall on an invisible flat surface behind the title. This does not track the geometry of the underlying footage. Shadows increase the sample budget from 12 to 128 and narrow the lights. Keep shadows off for faster previews. Existing manifests retain brass and no catcher.

Run the Blender checks with `blender -b --factory-startup --python-exit-code 1 --python tests/blender_titles.py`.

### Tracked lettering in Blender

Place a text layer inside one video shot and use Track from layer centre, or animate the layer manually. In Blender export, select that text layer and download both the cuts and current importer. One visible text layer up to 50 characters and 120 seconds can be converted. Channel 4 holds editable 3D lettering with position, relative scale, rotation and opacity keyed at 24 fps. The start frame follows the timeline. The title uses a fixed camera and the selected finish. Enable the 3D backing for better contrast. Font fit and colour can differ from the web preview. Tracking is screen-space only and does not solve camera depth or occlusion.

### Foreground masks on text

Select an unlocked text layer, move the playhead inside its range and choose Animate foreground mask. Drag the outline around the foreground subject. Add vertices before saving the first key. Save more keys as the subject moves. ATELIER interpolates matching vertices in screen space and hides the lettering inside the outline. Avoid crossing edges.

The Blender tracked title export includes the contour as an animated Cycles holdout. Re-download the importer for this feature. The holdout also hides the title backing and disables motion blur for the masked title scene. This workflow needs a hand-drawn outline and does not estimate scene depth.

### Track a foreground mask forward

On a text layer over an imported video, save a foreground polygon around a textured subject. With the playhead still on that key, choose Track mask forward. The editor samples the video locally, checks motion in both directions and moves the polygon where enough interior patches agree. It stops at a cut, the next manual key, the end of the layer or a loss of confidence. Moving away during analysis cancels the run. Undo restores the previous mask.

Review generated keys before export. The outline translates as a unit. Fast movement, repeated patterns, low texture, changes in shape and camera zoom can cause drift. Save a corrected mask at a later frame to restart there. This feature does not infer the initial silhouette or depth.

### Foreground suggestions and 3D camera solve

On a text layer without mask keys, open Animate foreground mask. Find outline locally estimates the largest contrasting subject against a simple background. AI outline + depth optionally sends one visible preview JPEG and a short subject description to the configured OpenAI vision route after confirmation. It suggests a polygon and a near, middle or far estimate. Review the vertices, save a key and use Track mask forward. The estimate is qualitative and does not drive the camera solve.

For separate offline matchmoving, download camera_fit.py and camera_scene.py from Blender export. Use Python 3 with NumPy and SciPy, FFmpeg and FFprobe, and Blender 4.3. Put a constant 24 fps clip with upright encoded pixels and no rotation metadata beside the scripts. Supply the actual horizontal field of view. Use new output filenames.

```sh
python camera_fit.py shot.mp4 solve.json --hfov 65 --seconds 3
blender -b --factory-startup --python-exit-code 1 --python camera_scene.py -- solve.json camera.blend
```

The solver tracks the first 1–10 seconds at 12 samples per second, triangulates stationary landmarks from the endpoints and estimates each camera pose. The final sample can be one frame short. It assumes a centered pinhole lens and fixes the endpoint baseline to one unit. Use textured scenes with parallax, constant intrinsics and little independent object motion. Reprojection checks can reject poor tracks but cannot guarantee an accurate camera. Rolling shutter, cuts, lens distortion and repetitive textures can produce drift. Inspect the landmark mesh in edit mode over the viewport movie. The separate scene has no rendered background, dense depth map or automatic compositing with the title export. Run python3 tests/camera_fit.py from the repo to check known camera motion and depth.

### Depth video and occlusion

Download depth_maps.py under Local media tools. Use upright, aligned input clips and new output filenames. The geometric path uses the camera solve described above, NumPy, SciPy and FFmpeg. For every frame through the final solved pose it projects sparse points and interpolates inverse depth with luminance guidance. This produces an approximate dense map at solve resolution. Moving objects and regions with no landmarks can be wrong.

```sh
python depth_maps.py shot.mp4 depth.mp4 --solve solve.json
python depth_maps.py shot.mp4 composite.mp4 --solve solve.json --composite titles.mp4 --threshold 0.6
python depth_maps.py shot.mp4 neural.mp4 --model depth.onnx --frames 24
```

White is near. Composite mode uses the original shot for near pixels, a matching version with the graphics for far pixels and the original audio when available. Use the same timing and framing. Adjust the threshold between zero and one. Import the result back to the vault.

The optional local model path needs ONNX Runtime and a trusted model with one fixed-size float32 NCHW RGB input, ImageNet mean and standard deviation, and one inverse-depth plane as the first output. No weights are included. It uses first-frame percentiles as the reference range, at most 1280 pixels on the long side and up to 2880 frames at 24 fps. The adapter test uses a simulated model and does not measure model quality.

### After Effects batch export

Open a trusted licensed AEP in After Effects, select up to 32 compositions in the Project panel and run Atelier.jsx. For multiple selections choose a destination folder. Existing output paths are skipped. Import one JSON at a time with its linked footage. Each composition has the same layer and size limits as single export. Adobe is still required to read binary projects.

### Service checks

Test services reports video provider configuration and credit dependencies without creating a video or a checkout. A configured key does not establish live entitlement. The encoder check runs a blank frame. Confirm that the result actually reports GPU NVENC before treating a remote encoder as GPU-backed.

### One-minute benchmark

In Director, select at least 90 seconds of main video and choose Prepare 90s → 60s local benchmark. The preset checks repeated file metadata and excludes B-roll from the source duration. Click Direct first cut to apply and export automatically if review finds no issues. Choose Verify playback and audio before downloading the JSON. The browser measures automatic editing and encoding separately from playback verification. It requires WebCodecs and a matching plan. The older withinMinute field measures speed alone. Use minuteBenchmark.technicalPass for the stricter test.

For a local 24 fps MP4, use a new output path and distinct clips with audio.

```sh
node scripts/montage.mjs edit.mp4 60 camera-a.mp4 camera-b.mp4 --director --benchmark --group
```

The MP4 report records SHA-256 hashes and rejects identical files even when renamed. Processing includes hashing, planning, encoding and the quality scan. It checks 1,440 frames, audio duration, black and frozen intervals, audio level and any supplied subtitle boundaries. With one input, add --srt=dialogue.srt to enable dialogue boundary repair before caption mapping. The technical result cannot establish that footage is raw, identify overlapping re-encodes or grade the story. Review the original footage, speech, pacing, captions and final cut separately.
