# ATELIER private alpha
Unpack and run python3 -m http.server 8080 --bind 127.0.0.1 in this directory. Open http://127.0.0.1:8080 with Chrome. No build, credentials or external runtime packages needed. The hosted source download link is unnecessary in the unpacked copy.

index.html supplies the shell. studio.js handles timeline state, Canvas preview, IndexedDB media, and MediaRecorder export. film.webp supplies generated sample photography. See guide.html for usage, research and engineering tickets. The planned production schema differs from this prototype. Do not submit prototype JSON to future workers without a migration.

Regression check: open a clean browser profile, split scene 1 at 1.5 seconds, switch to Flow, check 7 scenes and 24 seconds, undo to 6, duplicate to 7 and 28 seconds, reload, restore demo. Record a draft. Check duration, first and last frames. Repeat with a local video with audio, confirm sync and check memory usage before broader distribution.

## Motion update
Load both studio.js and motion.js. Select + Layer to add text or a still above the timeline. Layer bars use absolute project frames and move independently of footage. Drag the bar body to move or its edges to trim. Keys are relative to the layer start. Scrub on the ruler while selected to change values and create keys. Layers beyond the film end remain editable via their labels. Use Scene to return to clip controls.

Director & skills supports explicit visual recipes, including a fenced JSON block inside Markdown. Review before applying. Setting timing is optional and affects scene lengths, not layer positions. No model, code execution, or remote calls are involved. Capture scene style and save the JSON to reuse it. See example.json.
