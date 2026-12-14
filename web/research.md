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
