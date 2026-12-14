# ATELIER • Master build pack

Private browser alpha · 13 December 2026

Start with README.md for local setup. Use guide.html for the linked edition. This document combines product direction, research, architecture, agent assignments and the repository plan.

**Vision.** Turn a brief, approved media and a reference into editable scenes. Switch from quick story assembly to precise editing without rebuilding the work. Preserve manual corrections across formats and revisions.

**Available now.** Local media bin, storyboard and scene-linked five-row timeline, cuts, titles, basic camera movement, grades, image-statistics matching, local project persistence, JSON decision export and real-time WebM capture. Chrome tests covered the demo split, undo, duplication, reload and recording decode. Imported video and soundtrack sync need further testing.

**Proposed rollout.** First validate independent tracks and keyframes. Next add tenant-scoped cloud storage, reversible AI proposals and approved asset search. Follow with tested rendering workers, tracked usage and billing. Defer third-party code execution and a marketplace until isolation, licensing and unit economics are verified. The original 90-day roadmap and fast 4K target are planning assumptions.

# ATELIER • Market research and feasibility

Decision memo for the founding team • 13 December 2026 • USD unless indicated

## Recommendation

Start with the second cut. An agency has already won approval for a 30-second film. The client changes the offer, sends a different opening shot and asks for two formats and a Hindi version by evening. Can the editor deliver all four versions without losing the approved timing, graphics or end card?

This is a narrower and more measurable promise than replacing an entire desktop suite. Use permissioned property walkthroughs as the first test corpus, then repeat with product ads to test whether the workflow generalizes. The buyer is the agency owner, the daily user is an editor and the reviewer is an account manager. Each needs a different outcome. Measure cost per accepted version, minutes of editing and correction rounds respectively.

**Evidence boundary.** Vendor pages below establish advertised features and list prices. They do not measure speed, reliability, availability in every country or user preference. There were no customer interviews, purchases, competitive hands-on trials or production GPU tests in this research. Proposed features, goals and financial scenarios are hypotheses. The companion editor is an early implementation.

## What the buyer can already use

Prices reflect the displayed plan and cadence. Per-seat, workspace, credit and perpetual purchase models have different economics.

| Product and primary source | Observed offer | Implication for ATELIER |
| --- | --- | --- |
| [Mirage Tesseract](https://mirage.app/tesseract/use-cases/recreate-video) | Editable recreation of reference video including text, motion, graphics and sound. Free desktop tooling with separate agent costs. | Closest challenge to the reference workflow. Compare setup time and the number of corrections after swapping footage. |
| [CapCut EditPilot](https://www.capcut.com/resource/removing-pauses-from-talking-head-videos-which-capcut-route-fits-your-recording) and [keyframes](https://www.capcut.com/tools/keyframe-animation) | A PC editing agent handles spoken edits with timeline refinement. CapCut also documents keyframe animation. | The PRD understates low-friction tools. Benchmark manual correction after an automatic edit. |
| [Adobe Premiere](https://helpx.adobe.com/in/premiere/desktop/edit-projects/edit-video-using-text-based-editing/overview-of-text-based-editing.html) | Transcript selections feed timeline edits. | A clickable script alone gives existing Premiere users little reason to change. Preserve edit decisions for finishing elsewhere. |
| [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve) | Free edition offers UHD up to 60 fps for most 8-bit formats. Studio lists at $295 and adds text-based editing and AI tools. | A professional can already get high output quality cheaply. Measure labor saved every month. |
| [Descript](https://www.descript.com/pricing) | Creator displays $24 and $35 per person per month across billing options, 30 media hours, 800 AI credits, 4K export and Underlord. | Strong speech-first alternative. Test visually driven footage without narration alongside talking-head projects. |
| [OpusClip](https://www.opus.pro/pricing) | Starter $15 monthly. Pro $29 monthly or $174 annually, with brand kits, motion graphics, multiple ratios and Premiere/Resolve export. | The PRD's assumption that competitors trap users in MP4 is too broad. Test what survives a real handoff. |
| [Kapwing](https://www.kapwing.com/pricing) | Pro displays $16 per month on the annual view with a shared workspace, custom fonts, brand kit, 200 GB and 4K. | The proposed $39 Creator plan has a difficult comparison on storage and resolution. Sell revision speed. |
| [Captions AI Edit](https://captions.ai/help/docs/project/ai-edit) | Preset-driven edits include B-roll, transitions, captions, music and effects. | Compare the quality of an initial draft and the effort to change only one design choice. |
| [Runway](https://runway.com/pricing) | Standard $12 per month billed annually, 625 monthly credits, equivalent to 52 seconds of Gen-4.5 at listed rates. | Generated footage consumes a separate budget. Allow imported shots and quote generation costs before approval. |
| [Creatomate](https://creatomate.com/pricing) | Essential $45 per month billed annually, 2,000 monthly credits and API access. Its 289-short example assumes 30-second 720p vertical output. | A strong substitute for fixed templates. Test where variable shot lengths and manual creative decisions matter. |

**Buying decision.** A podcast team can start with Descript or OpusClip. A catalog producing thousands of fixed layouts should baseline Creatomate. A finishing artist already using Resolve should keep it for grading. The first ATELIER prospect is a team producing recurring campaigns where each revision changes enough to break a rigid template.

## Four opportunities to test

These are research questions. No claim of exclusive functionality follows from the vendor scan.

| Rank | Proposed workflow | Smallest experiment | Evidence against building it |
| --- | --- | --- | --- |
| 1 | Preserve approved elements across variants | Lock the logo, disclosure and final two seconds. Change the opening, price and language across four outputs. Show a before/after list of edits. | Existing templates achieve comparable turnaround or locked fields change silently. |
| 2 | Transfer selected visual traits | Use an agency-owned reference. Offer palette, cut lengths and type rhythm as independent switches. Preview changes on three new shots. | Editors repeatedly reset suggestions or prefer a saved preset. |
| 3 | Make Hindi and English revisions predictable | Use mixed-script copy, project names, rupee amounts and numerals. Show uncertain words and line wraps before render. | Correcting the generated captions takes as long as typing or a critical number changes without a warning. |
| 4 | Reuse an editor's decisions as a recipe | Save a declarative opening, title animation and closing sequence. Apply it to unrelated source clips and inspect each resulting edit. | Users only duplicate projects and never reuse the recipe outside the original campaign. |

Build a library of approved edits, safe layout constraints and repeatable evaluation footage with explicit permission. Keep each client's data separate. Count accepted suggestions by type. The useful learning is which changes survive review, especially after a second brief.

## Technical feasibility and design corrections

- **High confidence for a bounded editor.** A common project model can drive scene cards and track views. Use integer frames and a rational timebase, stable IDs and deterministic ordering. Test that switching views and undoing an edit recover the same project. A browser recording is a draft. [WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API) exposes media primitives, and a production pipeline also needs container handling, timestamps, audio synchronization and compatibility tests.
- **Moderate confidence for reference analysis.** A rendered video does not uniquely reveal its original LUT, fonts, layers or easing curves. Estimate characteristics with confidence and adjustable intensity. [Google's video documentation](https://ai.google.dev/gemini-api/docs/video-understanding) describes sampling, including a 1 fps static mode that can miss short events. Detect cut boundaries at source cadence. Use sampled vision for semantic tags and verify frames near cuts. Require licensed references and substitute owned typefaces and music.
- **Moderate confidence for speech alignment.** Evaluate [WhisperX](https://github.com/m-bain/whisperX) timestamps separately from transcript accuracy. Manually label 100 words across English, Hindi and mixed speech with music. Report median and 95th percentile word timing error and literal accuracy for names and numbers. Fall back to segment scrubbing when alignment fails.
- **High uncertainty for the 12–18 second 4K promise.** At 24 fps, a minute contains 1,440 frames. An 18-second deadline demands 80 frames per second across the system including overhead. Thirty 2-second chunks each hold 48 frames. With 6 seconds spent on scheduling, fetching, merging and upload, the remaining 12 seconds require 120 aggregate fps. At 60 fps that rises to 300. These are requirements, not observed performance. A 1 GB input on a 20 Mbps uplink alone takes at least 400 seconds. Separate upload, queue, first preview and completed master timings.
- **Codec decision.** [NVIDIA](https://developer.nvidia.com/video-codec-sdk) lists NVENC encoding for H.264, HEVC and AV1. Use a separate tested ProRes encoder. Carry overlap frames across transitions, trim to exact chunk boundaries and mix the continuous audio once. Compare distributed output with a single-worker reference.
- **High operational risk for arbitrary uploads.** Start with bounded JSON operations against a copy of the project. Treat Markdown as untrusted input. Do not evaluate arbitrary TSX or command strings in a browser or shared application process. Defer executable plugins until isolation, time limits, network restrictions, revocation and permission review have been independently tested.

### Dependency decisions before adoption

The current [OpenVideo repository](https://github.com/openvideodev/react-video-editor#license--commercial-usage) linked by the PRD's DesignCombo path describes different terms by organization size. Do not budget on the assumption of MIT. [Theatre.js](https://github.com/theatre-js/theatre#license) distinguishes Apache-licensed core from AGPL Studio. For a hosted curve editor, evaluate a custom interpolation layer. [Remotion](https://www.remotion.dev/pricing) advertises free eligibility for individuals and organizations up to three people. Its paid automation plan lists $0.01 per render with a $100 monthly minimum. [FFmpeg](https://www.ffmpeg.org/legal.html) describes optional components that change the applicable license. Record exact versions, build flags, font and media permissions, plus the distribution model for review before launch. Process isolation alone does not settle licensing.

## Pricing and cost model

The PRD proposes $39 Creator and $129 Maison monthly. Test both as offers before building billing. The following model assumes 75% gross margin as an internal target. All inputs need replacing with measured bills.

| Monthly scenario | Creator | Maison |
| --- | ---: | ---: |
| Revenue | $39 | $129 |
| Maximum direct costs at 75% margin | $9.75 | $32.25 |
| Full storage at $0.0185 per GB-month | $0.93 for 50 GB | $18.50 for 1,000 GB |
| Remaining for every other direct cost | $8.82 conservatively | $13.75 |
| Assumed completed cloud masters | 30 | 100 |
| Approximate ceiling per master before other expenses | $0.294 | $0.1375 |

[Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) lists a transition from $0.015 to $0.0185 per GB-month in 2027. The table uses the higher planning rate, ignores free allowances and assumes a decimal TB. Budget extra for proxies, versions and failed renders. Assuming 60 aggregate L4 GPU-seconds per successful job at [Modal's listed rate](https://modal.com/pricing) of $0.000206 per second gives $0.01236 in GPU charges alone. At 600 GPU-seconds that becomes $0.1236. Wall time and aggregate worker time differ. Measure compute, memory, egress, retries, models, licensing, payment fees and support per accepted master. At just 20 paying workspaces, an applicable $100 monthly license minimum consumes $5 per workspace.

**Pricing test.** Keep draft previews local. Meter source minutes analyzed, storage and completed masters separately. Show estimated credits before a cloud job and do not charge twice for retries. Begin with limited storage and measured allowances. Defer unlimited reference processing and the proposed 20% marketplace commission until repeat usage and rights review are established.

**Opportunity sizing.** No verified count of suitable agencies was found in the reviewed product sources. Use a bottom-up funnel. A scenario with 200 qualified agencies, 20% accepting a trial and 25% of those converting yields 10 paying workspaces. At $129 each that is $1,290 monthly recurring revenue or $15,480 annualized before churn. Halving trial acceptance halves revenue. This is a sensitivity example, not a market estimate. At an assumed $15 per editor-hour, Maison needs to save 8.6 hours a month, about 26 minutes each across 20 projects, before switching costs. Replace the hourly input with each team's own figure.

## Four-week validation protocol

1. **Week one, discovery.** Recruit six property marketing teams and six product studios that make at least ten variants monthly. Ask each to show its last approved version, the revision request and the finished cut. Record time, software, error types and the person approving spend. Avoid leading questions about AI. Use written permission and redacted copies.
2. **Week two, paired benchmark.** Prepare two equivalent briefs, each with six clips, an approved end card, music and bilingual copy. Produce a 30-second vertical draft. Then swap the opening, revise the offer and output both languages in vertical and landscape. Counterbalance tool order across editors. Compare each team's usual workflow with ATELIER. Record all manual help, uploads, waits and failed attempts. Score missing functions as failures. Have a reviewer unaware of the tool rate readability, framing, pacing, brand fit and factual accuracy.
3. **Week three, repeat use.** Offer five teams a second project using their own assets. Observe whether they reopen without assistance. Ask for a paid pilot at the proposed price or document the concrete blocker. A verbal compliment does not count. Measure the time from opening the brief to reviewer acceptance.
4. **Week four, decision.** Proposed gates are eight of twelve teams completing the revision without assistance, median time savings of at least 30%, no changed locked disclosures or prices, comparable blind quality and three of five pilots choosing to pay. If the workflow wins but price fails, test a smaller allowance. If only bulk substitutions win, narrow the product to campaign versioning. If accepted quality falls, improve manual corrections before adding generation.

### Release evidence to collect

Log anonymized project ID, tool, brief, device, browser, duration, upload seconds, active editor minutes, time waiting, revision count, critical errors, accepted exports, direct cost and seven-day reuse. Do not collect raw client copy in analytics. Report failures in the denominator. For cloud performance, test 10, 30 and 60 seconds of footage at 1080p and 4K, simple and layered edits, cold and warm workers, and concurrent jobs. Run 30 repeats per critical condition before quoting a preliminary p95. Verify frame counts, cut boundaries, audio drift below one frame, missing fonts and recovery after interruption. Publish hardware and workload alongside any speed claim.

# ATELIER • Engineering blueprint

13 December 2026 · Proposed architecture for the private alpha’s successor

## Build the shortest valuable workflow first

Start with an agency editor making a 30-second property tour. Import a talking-head clip and six walkthrough shots. Preserve the approved price and disclaimer, remove gaps, align Hindi and English captions, then render a vertical ad and a landscape cut. A client changes the price. Update one approved text field, regenerate both outputs, and identify exactly which frames changed. That revision is the acceptance test for ATELIER.

The private alpha uses a local browser compositor and real-time capture. Everything below is an implementation plan. The uploaded transcript describes earlier prototypes but does not supply their code. Its speed, compatibility, pricing and enterprise claims require independent tests. All performance gates below are proposed thresholds.

## 1. Architectural decisions

- Keep one editor, one versioned timeline and one frame evaluator. Integrating multiple complete editors creates conflicting clocks, selection states and histories. Borrow individual components only after a measured trial.
- Keep familiar editing available offline. Cloud processing starts when the user selects a cloud operation and sees what will be uploaded. Do not send footage to a model by default.
- Separate the control plane handling identity, project revisions and job status from the media plane that decodes files, runs models and renders masters. A browser closed during a cloud job must be able to reconnect.
- Prefer a single Postgres database with full-text search and optional pgvector, one private object store, a durable queue and one container image per worker class. Add more services only after measuring a bottleneck.

### Repository boundaries

- `apps/studio-web` • TypeScript and React for the shell. Keep the current editor available while extracting pure timeline functions. Zustand holds selection, viewport and optimistic changes. The frame loop runs outside React. Next.js is optional for the authenticated account surface.
- `packages/timeline` • Zod runtime schemas, JSON Schema for Python, migration fixtures, reducer, operation inversion, timeline hashing and time conversion.
- `packages/compositor` • Pure evaluation of a revision at frame F into ordered draw operations. Canvas and WebGPU adapters consume the same result. Keep fonts, color transforms, effect versions and random seeds in the render manifest.
- `apps/api` • TypeScript HTTP application with OIDC sessions, workspace membership, object grants, project history, quota reservations and signed job events. Never place service keys in the browser bundle.
- `workers/ingest`, `workers/director`, `workers/render` • Isolated consumers for media validation, Python analysis and deterministic export. The Director can propose edits but cannot write a project.
- `packages/skill-sdk` • Typed operations, capability declarations, fixtures and a validator. No arbitrary code execution in the initial release.

## 2. Timeline contract

Preserve the PRD’s MasterTimelineJSON import format. Convert decimal seconds at the boundary into integer frames using a rational frame rate. Round the start and end separately from absolute timestamps. Keep audio positions as 48 kHz sample offsets and original variable-frame-rate presentation timestamps in source metadata. Use half-open intervals [start, end) so adjacent clips never share a frame.

Illustrative operation sent to the project API

```json
{
  "schemaVersion": 2,
  "baseRevision": 17,
  "operationId": "op-930",
  "operations": [
    {"op":"split","clipId":"walkthrough","atFrame":96,"newId":"walkthrough-b"},
    {"op":"setText","clipId":"headline","value":"Private garden"},
    {"op":"setKey","clipId":"walkthrough-b","frame":0,"property":"scale","value":1.04}
  ]
}
```

A project stores resolution, rational fps, color space, assets by immutable digest, scene IDs, clip IDs, source ranges, track order, transitions, keyframes, transcript references and locked brand fields. Derive duration from clip ends. Store a scene’s ownership of its clips once. Moving a scene shifts all attached clips atomically. Keep a background score independent unless explicitly linked. A split preserves source position and interpolates a boundary keyframe. Validate trimmed source handles before allowing a dissolve.

Flow is a projection of scene groups. Precision exposes FX, type, overlays, media and audio. Switching modes must produce zero operations. If an advanced overlap cannot be represented in Flow, show a protected group that opens in Precision. Never flatten those edits. Presence, cursor and current zoom stay outside revision data.

Validate all operations against the current revision, membership, locked fields, source duration, unique IDs, finite numeric ranges, allowed properties and maximum resource use. Reject the whole batch on error. Persist the forward and inverse operations together. Undo creates a new revision. Save a snapshot every 50 edits and at export. Replaying the intervening operations must yield the same canonical hash.

## 3. Playback and media ingestion

1. Inspect codecs and dimensions before allocating large buffers. Probe actual decoder and encoder configurations. [MDN’s WebCodecs guide](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API) explains both device variability and the separate need for a demuxer and muxer. Trial Mediabunny for MP4/WebM I/O. Keep HTML media playback as a fallback.
2. Use a dedicated worker for decoding and prefetch. Limit buffered frames, close released VideoFrames, and cancel obsolete seeks. A 3840 × 2160 RGBA frame occupies 31.6 MiB. Eight uncompressed frames already consume about 253 MiB before GPU copies. Prefer 540p or 720p proxies while interacting.
3. Anchor playback to the audio clock. For a seek, decode from the preceding keyframe and discard up to the requested timestamp. Drop late preview frames only. Render every frame for master export. On GPU loss recreate the device or switch to Canvas with reduced preview resolution.
4. Start with SDR Rec.709. Normalize input rotation, pixel aspect, transfer and range metadata. Composite in linear light using premultiplied alpha. Use a tested output conversion and preserve metadata. Flag HDR until a validated tone-map path exists. Pin font files and shaping for Hindi conjuncts, mixed scripts and line wrapping.
5. Local drafts use IndexedDB for revisions and browser file storage for large media when available. Report quota errors and provide a portable manifest with relink by digest. A manifest alone cannot recover source media.
6. Cloud uploads use a new quarantine key with a short-lived [R2 presigned PUT](https://developers.cloudflare.com/r2/api/s3/presigned-urls/). Restrict CORS to the application origin. Treat links as bearer credentials. Validate actual bytes, checksum, track count and decode limits in an isolated worker. Promote the verified copy to a new immutable key, then create thumbnails, waveform peaks, proxy, transcript and tags. Reject unsupported files with a conversion hint.

## 4. API and data ownership

Use workspace-scoped primary or composite foreign keys and tenant policies on every data table. Derive the user from the session, resolve membership on every request and check it again when granting downloads. Roles are owner, editor and viewer. Require a separate export permission when client footage is restricted.

- `workspaces / memberships` hold role and policy. `projects / revisions` hold head revision, hash, author, snapshot pointer and operation batch. A unique project and operation ID prevents duplicate writes.
- `assets / derivatives / rights` hold digest, object key, duration, owner, permitted uses, expiry and provenance. `segments` stores timestamped transcript, embedding version and tags. Apply workspace and permitted-use filters before ranking.
- `jobs / attempts / outbox` hold input digest, lease, progress, cost, output and retry state. `usage_ledger / entitlements / audit_events` track reserves, settlement, plan limits and sensitive actions.
- `POST /v1/projects/{id}/edits` accepts the batch above. Return the revision and hash on success, 409 plus current head on conflict, or 422 plus the failed operation index on invalid input. Rebase only independent edits. Show a choice for competing trims.
- `POST /v1/assets` reserves bytes and returns an upload grant. `POST /v1/assets/{id}/complete` schedules inspection. `GET /v1/assets/{id}` returns readiness and allowed derivatives.
- `POST /v1/projects/{id}/proposals` accepts a revision, selected assets and task. `POST /v1/projects/{id}/renders` pins a revision and output preset. Return 202 with a job ID. `GET /v1/jobs/{id}` supports reconnect and polling. `DELETE /v1/jobs/{id}` requests cancellation.

Commit a job row, quota reserve and outbox event in the same transaction. Workers lease jobs, heartbeat and write temporary results. Verify output before an atomic publish. On transient loss retry twice with jitter. Send corrupt media straight to a user-visible failure. Settle usage once by unique job ID and release unused reserves. A job cancelled before completion must never replace a prior master.

## 5. AI Director, reference analysis and extensions

- Transcribe a mono speech proxy with multilingual Whisper, then apply [WhisperX](https://github.com/m-bain/whisperX) forced alignment where the language is supported. Keep uncertain words at segment granularity. Evaluate Hindi, English and code-switching separately. Compare against human-marked speech and check names, numbers and currency manually. Caption corrections do not alter the source voice.
- Detect cuts on consecutive proxy frames with [PySceneDetect AdaptiveDetector](https://www.scenedetect.com/docs/latest/api/detectors.html). Mark flashes, pans and fades for review. Feed representative frames per shot, transcript windows and approved asset IDs to a pinned Gemini Flash-class model. [Gemini’s default one-frame-per-second sampling](https://ai.google.dev/gemini-api/docs/video-understanding) can miss rapid edits. Keep frame timing under deterministic code.
- Compute a reference profile from median shot duration, duration quantiles, five palette clusters, luma percentiles, motion intensity and type placement. Offer independently adjustable pacing and grade. A finished frame cannot uniquely identify the original LUT, scene lighting or font. Label the result an approximation. Never transfer reference logos, voices or footage automatically.
- Find candidate B-roll through lexical and embedding search, then rerank by usable length, orientation, continuity and relevance. Ask the model for a bounded operation list with source IDs, rationale and confidence. Reject unknown clips, invented claims and over-budget edits. Show a before/after preview and apply approved changes in one undoable transaction. Fall back to manual editing on model failure.
- For variants, reference a shared master plus crop and layout overrides. Track the subject, then constrain crops by text safety margins. Flag ambiguous faces for manual repositioning. Keep disclaimers readable in every output.
- Start skills with typed JSON recipes. Treat uploaded Markdown as untrusted text for translation to a reviewed recipe. Do not interpret arbitrary shell commands, package installs, remote URLs or scripts. Imported After Effects projects require an authorized export to supported media or a separately rebuilt native effect. Verify redistribution rights for each pack.
- Consider executable skills only after a separate isolation review. Require disposable microVMs, no secrets or network, read-only approved inputs, CPU and memory caps, a five-second execution budget, bounded output and full patch validation. Defer third-party code sales, generated voice and lip sync until rights, consent and abuse-reporting controls are tested.

## 6. Export pipeline and feasibility

Browser capture is a draft path. For a master, freeze the timeline hash, source digests, font digests, evaluator version, seed and export preset. Decode originals at source timestamps. Evaluate each output frame at its absolute index using the shared evaluator in a pinned worker environment. Composite, encode video, mix the full audio program once, mux, inspect with ffprobe and verify playback before offering the download.

Use H.264 and AAC in MP4 for the first supported master. Benchmark CPU encoding against GPU H.264 on [supported NVENC hardware](https://docs.nvidia.com/video-technologies/video-codec-sdk/13.0/nvenc-application-note/index.html). Budget separate CPU capacity for ProRes. Hardware encoding alone does not accelerate typography layout, masks, decoding, storage or queue delays.

A 60-second 4K film at 24 fps contains 1,440 frames. An 18-second finish requires 80 frames per second end to end. With six seconds consumed by queueing, setup and finalization, that rises to 120 fps. At 60 fps the same budget needs 300 fps. A 1 GB upload at 20 Mbps alone takes roughly 400 seconds. Measure from both upload start and assets-ready time. The PRD’s 12–18 seconds remains an experiment.

Start with a single-worker baseline. Compare 1, 4, 8 and 16 workers using the same 60-second clips. For two-second chunks, partition by absolute frame ranges, decode with transition and motion-blur handles, discard padding, start independent groups of pictures and verify timestamps at each seam. Render stateful effects sequentially unless their state can be checkpointed. Compare pre-encode frames to the baseline and decode the final file to check drift. Never mix compressed audio separately per chunk.

Track cold and warm p50/p95, failures, bytes read and cost per successful minute across simple cuts, text-heavy edits and stacked effects. Example only, eight workers billed for 30 seconds each at an assumed $1.50 per hour cost $0.10 before storage, inference and retries. Actual rates and measured utilization must replace these inputs before pricing.

## 7. Release plan and operating gates

Indicative milestones for a small team. A failed gate moves the next date. The first 90 days target a limited beta.

1. **Days 1–14 • Timeline foundations.** Extract the reducer, write a legacy importer and preserve original files. Require 100 round trips between modes with identical hashes, exact undo after a split and zero drift on a ten-minute fractional-rate fixture.
2. **Days 15–30 • Editing reliability.** Add proxy playback, five tracks, keyboard trim, Bézier interpolation, local recovery and a single-worker 1080p export. Require 30 consecutive successful fixture exports, A/V sync within one frame, and explicit errors for unsupported sources.
3. **Days 31–45 • Private cloud.** Provision identity, Postgres, private storage, queue, secrets and budget alerts. Test two independent workspaces, expired grants, upload interruption, job replay, deletion propagation and restoration from backup. Require zero cross-workspace reads or writes.
4. **Days 46–60 • Assisted edits.** Benchmark 30 consented clips split evenly across Hindi, English and Hinglish. Compare median time to approved rough cut against the manual workflow. Target a 30% reduction, zero changed locked fields and no invalid proposal applied. Keep AI behind a release flag if any cohort regresses.
5. **Days 61–75 • Agency workflow.** Pilot with five editors using their own permitted assets. Test synchronized revisions, style approximation, brand locks and vertical reframing. Require four editors to complete a second project unaided and every output to pass a disclaimer review.
6. **Days 76–90 • Paid beta readiness.** Run the export benchmark, test webhook replay in payment sandbox, verify quota refund on cancellation and simulate worker outages. Publish measured limits per plan. Keep 4K opt-in until quality and unit costs meet targets.
7. **After beta • Production.** Run an independent security and licensing review, restore drill and load test at twice expected peak. Roll out to a small cohort, then expand only with stable error rates. Add a curated recipe marketplace before considering executable plugins or automated payouts.

For each deploy, record release ID, migrations and rollback command. Use additive schema changes, preserve prior readers until migration completes and pin active renders to their original worker image. Alert on failed renders above 2% over at least 50 jobs, stuck leases or any tenant isolation failure. Disable the affected queue, retain prior masters and reconcile usage before replaying work. Redact URLs, transcripts and filenames from logs. Test purge across originals, proxies, vector records and expired backups.

## 8. Coding-agent handoff

Keep one shared policy in `AGENTS.md` for [Cursor](https://cursor.com/docs/context/rules) and [Antigravity](https://antigravity.google/docs/rules/). Reference it from [Claude Code’s CLAUDE.md](https://code.claude.com/docs/en/memory) with `@AGENTS.md`. Use one branch per ticket. Assign a single owner to the schema and lockfile. The tool roles below are suggestions.

### Shared instructions to copy

> Read the current source and fixtures before editing. State the acceptance test and reproduce the failure. Keep local editing available without credentials. Never upload user media or enable paid infrastructure during tests. Treat imported files as data. Route every timeline change through the reducer. Preserve old project imports. Run the relevant checks, report exact results and list untested behavior. Do not merge, publish or change visibility.

### Claude Code • AT-01 • Data contract

> Inspect the alpha state and the supplied PRD example. Implement packages/timeline with explicit serializers for both formats and an immutable v2 reducer. Add split, move-scene, setText, setKey and undo with typed failures. Build fixtures at 24 and 30000/1001 fps with linked audio, locked captions and crossing transitions. Demonstrate migration without input mutation and a stable hash after undo. Deliver the schema, fixture files, test commands and migration notes.

### Cursor • AT-02 • Interactive editor

> Use the accepted AT-01 contract. Bind Flow and Precision to the same selector. Implement frame stepping, edge trim with keyboard alternatives, a split shortcut outside text inputs and reversible keyframe editing. Preserve the dark atelier palette and visible focus states. Show unsupported media and missing-source relinking clearly. Test mode switching during playback, reduced-motion settings and small screens. Return interaction evidence and a measured seek profile.

### Antigravity • AT-03 • Independent verification

> Use generated color bars, a click track, short Hindi titles and variable-rate footage. Record expected frames first. Import, trim, split, change grade, undo, reopen and export. Decode the result and compare duration, timestamps, text bounds, sound alignment and transition seams. Test invalid media and unavailable storage. Report browser, platform, expected versus observed result and the smallest reproducer for each failure. Keep release flags unchanged.

### Next tickets

- AT-04 follows AT-01. Implement authenticated revision writes, private uploads and an outbox queue. Replay a request twice and prove one mutation and one charge reservation.
- AT-05 follows AT-03 and AT-04. Implement one deterministic worker and benchmark before enabling parallelism. Attach output probes, seam comparisons and a cost report.
- AT-06 follows AT-04. Implement model adapters with recorded, permission-cleared fixtures. Test empty, malformed and stale proposals. Enforce preview and approval.
- AT-07 follows AT-05 and AT-06. Run the property-tour acceptance test, compare both aspect ratios, rehearse rollback and document remaining blockers.

## 9. Dependency decisions before commercial release

[Theatre.js](https://github.com/theatre-js/theatre#license) distinguishes Apache-licensed core from AGPL Studio. Evaluate the core independently and implement the editor controls in-house. [Remotion](https://www.remotion.dev/docs/license) has its own commercial eligibility and pricing rules. Keep it optional. [FFmpeg](https://ffmpeg.org/legal.html) terms depend on build options and linked components. Record the precise binary, build flags and distribution model. Process separation alone does not settle licensing obligations.

Before shipping any fork, capture repository URL, exact commit, package-level license, transitive dependencies, asset permissions, required notices and review owner. Do the same for model weights, fonts, sound packs and footage. The transcript’s repository descriptions are leads for review. They are insufficient evidence for redistributing third-party code or assets.

# ATELIER • Repository decisions

13 December 2026 · Private alpha · Source and licensing review

**Decision.** Keep the current editor as a baseline. Own the timeline, edit commands, brand rules and review experience. Adopt a library only when it passes a small comparison against that baseline. None of the 16 upstream projects below is bundled with this alpha. The ZIP includes the working ATELIER code and the assessment of those projects.

**Why this matters.** A property agency approves an edit, then changes the price. A reliable system must update that text across approved versions without shifting a cut or touching the disclaimer. Owning the timeline makes that test independent of which editor, speech model or renderer is used.

## Repository shortlist

Each name links to the upstream project. First means a candidate for the next implementation sprint. Pilot means test in isolation. Later means demand or performance should justify it. Reference means compare behavior. Hold means resolve terms before integration. License labels reflect upstream disclosures, subject to version-specific review.

| Repository | Decision | License signal | ATELIER use and acceptance check |
| --- | --- | --- | --- |
| [OpenCut-app/OpenCut](https://github.com/OpenCut-app/OpenCut) | Reference | MIT | Compare media bin and timeline interactions in an isolated demo. Score the same six-shot edit against ATELIER. Check asset and subpackage terms before reuse. |
| [openvideodev/react-video-editor](https://github.com/openvideodev/react-video-editor) | Hold | Custom dual license | The former DesignCombo link redirects here. Confirm company eligibility, redistribution and Remotion terms before any fork. Keep the existing editor if rights are unclear. |
| [colinhacks/zod](https://github.com/colinhacks/zod) | First | MIT | Validate versioned timeline JSON at import and every agent boundary. Reject negative durations, missing source IDs and unknown operations. |
| [pmndrs/zustand](https://github.com/pmndrs/zustand) | First | MIT | Use the vanilla store for selection, commands and undo. Keep blobs outside history. Verify undo restores the exact previous document. |
| [TanStack/virtual](https://github.com/TanStack/virtual) | Later | MIT | Virtualize the media bin when thumbnail count becomes expensive. Benchmark 1,000 assets and keyboard navigation before adopting. |
| [dockview/dockview](https://github.com/dockview/dockview) | Later | MIT base, proprietary enterprise | Put vault, preview and inspector into resizable panels. Restrict dependencies to community packages. Test restoring layouts after a panel disappears. |
| [Vanilagy/mediabunny](https://github.com/Vanilagy/mediabunny) | Pilot | MPL-2.0 | Prototype timestamp-aware demux and mux for WebCodecs. Keep modifications isolated and review source availability duties. Test variable-rate phone video and unsupported codecs. |
| [bbc/peaks.js](https://github.com/bbc/peaks.js) | Hold | LGPL-3.0 | Compare waveform controls with drawing min/max peaks on Canvas. Check browser distribution and relinking obligations before shipping. |
| [motion-canvas/motion-canvas](https://github.com/motion-canvas/motion-canvas) | Reference | MIT | Evaluate a masked title rise at frames 0, 12 and 24. Keep animation data in the ATELIER schema so a renderer can be replaced. |
| [theatre-js/theatre](https://github.com/theatre-js/theatre) | Pilot | Apache-2.0 core, AGPL-3.0 Studio | Test only core for curve interpolation. Build original keyframe controls. Verify the browser bundle excludes Studio and review dependencies. |
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | Hold | Custom license | Benchmark React motion templates only after confirming SaaS and rendering terms. Compare first-frame cost with the native compositor. |
| [FFmpeg/FFmpeg](https://github.com/FFmpeg/FFmpeg) | Pilot | Build-dependent LGPL or GPL | Generate proxies and probe audio timestamps in a separate worker. Archive the binary hash, build configuration, linked codecs and license output. Review distribution separately. |
| [openai/whisper](https://github.com/openai/whisper) | Pilot | MIT code and weights | Transcribe permissioned Hindi and English material locally. Score names, prices and numbers manually. Return segments for editor approval. |
| [m-bain/whisperX](https://github.com/m-bain/whisperX) | Later | BSD-2-Clause code | Align transcript words after transcription. Check language coverage, alignment weights and speaker model permissions separately. Fall back to segment timestamps. |
| [Breakthrough/PySceneDetect](https://github.com/Breakthrough/PySceneDetect) | Pilot | BSD-3-Clause | Extract candidate cuts for a reference pacing profile. Count false cuts on flash frames and missed dissolves against hand labels. |
| [e2b-dev/E2B](https://github.com/e2b-dev/E2B) | Later | Apache-2.0 repository | Evaluate disposable skill execution with no secrets, blocked network and strict limits. Check service pricing and data terms. Start with declarative JSON only. |

## What to build in your own repository

Use one private repository while one team owns delivery. Keep optional forks separate and preserve their upstream history and notices. The hosted alpha already has a private Sites source repository. The archive is a source snapshot without Git history. No GitHub mirror was created.

| Proposed location | Responsibility | First test |
| --- | --- | --- |
| apps/studio | Move index.html and studio.js here after recording baseline behavior | Existing six scenes still open |
| packages/timeline | Migrations, schema, rational frame rates, operations and history | Split at frame 36 preserves 576 total frames |
| packages/compositor | Pure frame evaluation, layer ordering and motion curves | Compare preview and export at each cut |
| packages/skills | Allowlisted edit proposals and review diffs | Reject attempts to change a locked caption |
| apps/api | Ownership, revisions, signed media access and job status | Cross-account reads fail and stale writes conflict |
| workers/media | Proxy, thumbnail, audio peaks and source metadata | Handle rotated phone footage with audio |
| workers/analysis | Speech, shot boundaries and reference style statistics | Missing model returns a recoverable job state |
| workers/render | Frozen snapshot, rendering, mux and quality checks | Retry one segment without duplicating a frame |
| tests/fixtures | Synthetic and licensed clips with expected decisions | Track rights, checksums and expected frame counts |

## First three pull requests

1. **Claude Code — schema.** Work on feat/timeline-contract. Convert the existing clip array into ordered tracks. Map n to durationFrames, offset to sourceInFrames and m to a stable asset identifier. Derive start frames by cumulative sum. Keep the old document until round-trip tests pass. Commit fixtures and validation errors with the migration.
2. **Cursor — independent editing.** Branch from the reviewed schema. Add body drag, edge trim and keyboard nudges for a single title. Put pointer previews outside undo history. Commit one command on release. Escape cancels. A title must span two scenes without moving either scene. Test both editing views.
3. **Antigravity — verification.** In a clean checkout reproduce the six-scene baseline. Export at 16:9 and 9:16. Probe real frame counts and audio timestamps. Compare cut boundaries, retain failure traces, and block promotion on drift greater than one frame. Record browser, hardware and input checksums. Do not modify expected outputs merely to pass.

Use one owner per branch. Require review for schema, dependency and deployment changes. Keep secrets outside the repository. Store large licensed assets outside Git. Promote a tested commit and keep a previous build plus a compatible document reader for rollback.

## Running the source and preparing an optional private GitHub copy

Extract the ZIP into a new directory. Open a terminal there and run the following locally.

```sh
node --check studio.js
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080 in Chrome. No dependency install or API key is required for this baseline. If you later want a separate GitHub repository, create an empty private repository first. After reviewing the files, use these commands in the extracted copy only. Replace YOUR_ACCOUNT with the owner name.

```sh
git init -b main
git add index.html studio.js film.png guide.html README.md research.md architecture.md repositories.md repositories.csv ATELIER-master.md
git diff --cached --stat
git commit -m "Preserve ATELIER private browser alpha and design decisions"
git remote add origin https://github.com/YOUR_ACCOUNT/atelier-private.git
git push -u origin main
```

That optional mirror has no deployment connection. Keep the hosted repository as the release authority until you deliberately change the deployment workflow.

## Before adopting any dependency

Use repositories.csv as the decision register. For each proposed package record a release tag and immutable commit, inspect the exact package license and notices, inventory transitive dependencies, verify recent maintenance and supported runtimes, and assign a reviewer. Run a representative benchmark and capture the fallback. Recheck when upgrading. A public repository alone gives no assurance about bundled stock footage, fonts, weights, hosted APIs or commercial deployment.

Review the [original DesignCombo redirect](https://github.com/designcombo/react-video-editor), [Remotion terms](https://www.remotion.dev/docs/license), [FFmpeg legal notes](https://ffmpeg.org/legal.html) and [Mozilla MPL FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/) before making a commercial decision. This inventory is a preliminary technical screen. No third-party commit has been approved, installed, benchmarked or audited here.

