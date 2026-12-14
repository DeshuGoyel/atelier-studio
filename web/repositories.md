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
