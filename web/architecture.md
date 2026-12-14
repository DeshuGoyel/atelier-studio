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
