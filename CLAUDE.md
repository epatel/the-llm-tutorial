# The LLM tutorial

A single-page HTML tutorial that explains LLMs from neurons to agents (see `README.md` for the section list). It uses the same shell as the tutorials in `../tutorials/` (see `../tutorials/cards/tutorial-spa.md` and `../tutorials/cards/add-tutorial-section.md`), so that it can move into that collection later.

## Structure

- `index.html`: inline CSS (the shared tutorial CSS, then `.flow-steps`, then the `Animated scenes` block with the SVG class vocabulary `sc-*`), the DOM shell, and an inline script: `escapeHTML`, `tooltips`, `codeBlock(lang, code)`, `const sections = [...]` (`{ num, title, short, html }`, 0 to 18; 18 is the quiz), then the shared navigation, quiz, and theme code. `go()` calls `Scenes.init()` on the active section.
- `theme.js` (local copy) sets all color variables. The page uses `<html data-theme-name="llm">`. The `llm` accent is coral.
- `scenes/core.js`: the scene player (`Scenes.def`, `Scenes.init`, helpers in `Scenes.h`). Read its header comment before you add a scene.
- `scenes/model.js` (`loop`, `neuron`, `network`, `descent`, `backprop`), `scenes/text.js` (`bpe`, `tokenizer`, `embed`, `attention`, `transformer`, `sampling`, `thinking`), `scenes/system.js` (`pretrain`, `context`, `ctxlive`, `agent` with `data-script="port"` or `"fix"`).

- `overview.html`: a separate, self-contained page (inline CSS and JS, plus `theme.js`). One SVG world holds nine layers, from the inside out. Each entry in `layers` has `frame` ([x, y, w, h] in world units), `name`, `title`, `text` (STE), `more` (the section to link), an optional `keep` (a box that stays after the frame fades), and `build(L, s, f)`. Each layer is about twice the size of the one inside it. Draw with the layer's own scale: `s` for line widths, `f` for font size, so that text is readable at that zoom. Groups: `L.core` stays, `L.detail` shows only at its own step, `L.outer` (frame) shows at its own step and the next one, `L.back` is under everything. The camera fits `frame` beside or above the card, and zooms in log space.

A scene is `<div data-scene="NAME"></div>` in section HTML. The player builds the frame (header, SVG stage, optional controls, Play / Step / Reset / speed bar, narration line, legend). A scene is a list of steps: each step animates for `dur` ms, then holds for `hold` ms so that the reader can read its `say` sentence. Scenes play by themselves only while they are on screen, and never with `prefers-reduced-motion`.

`codeBlock` languages: `python`, `json` (highlighted), `text` and `pseudo` (not highlighted, labels "Output" and "Pseudocode").

## Visual rules

- Every visual is a scene or an HTML element styled by the page. Do not add Mermaid or one-off widgets: they do not match the scenes. (Mermaid is not loaded. The guarded Mermaid code in `go()` is part of the shared shell.) For a static sequence, use `<ol class="flow-steps">`.
- One color meaning everywhere: `--pos` (the accent) is positive, chosen, or "flows forward". `--neg` (blue) is negative. `--grad` (violet) is a gradient or a backward signal. `--node` is zero. Use `vcol(v)` for a signed value and `pcol(p)` for a probability or weight.
- Use the `sc-*` classes, not inline colors, so that both themes work. Check every scene in dark and light.
- Each step changes one thing, and its `say` sentence tells what changes and why.
- All scenes share one arrow marker, `url(#scArrow)`, defined once by `core.js`. Do not define markers with fixed ids inside a scene.
- Numbers in scenes are illustrative. Say so in the scene note or legend.

## Rules

- **Prose is Simplified Technical English (STE-flavored).** This includes the `say`, legend, and note text in `scenes/*.js`. Follow `../tutorials/cards/ste-rewrite.md` and `../agent-skills/ste-writing/SKILL.md`: max 25 words per descriptive sentence, active voice, no phrasal verbs, no contractions, no semicolons, no em dashes in prose, American spelling, one name for one thing. Code blocks, `<code>`, `title:` and `short:` values are out of scope.
- Keep it `file://`-friendly: no `fetch`, no modules, no build step.
- Inside a section `html` template literal: write a literal `${` as `\${` and a backtick as `` \` ``.
- When you add or remove a section: renumber `num`, `title`, and the inner `<h1>`, update the static `SECTION 0 / N` placeholder, the `overviewStepOf` array (section → overview step for the sidebar link), the cross-references ("section 12") in prose and glossary, the intro's part list, and the README table.
- Links to sibling tutorials use the live site `https://rpi5.memention.net/tutorials/...`. If the tutorial moves into `../tutorials/llm-tutorial/`, change them to relative links, load `../theme.js` instead of the local copy, keep `scenes/` next to the page, add the `llm` accent to the shared `theme.js`, add back the shell's `← All tutorials` back-link (removed here on purpose), and add a landing-page card.

## Verify a change

```sh
# syntax check of the inline script
python3 -c "s=open('index.html').read(); open('/tmp/check.js','w').write(s[s.rindex('<script>')+8:s.rindex('</script>')])" && node --check /tmp/check.js
for f in scenes/*.js; do node --check "$f"; done
python3 -m http.server 8765   # then open http://localhost:8765/ and step through all sections
```

In the browser, step through every scene in a changed section, in both dark and light themes, and check the console for errors. A hash-only change of the URL does not reload the page: add a query such as `?v=2` to force a reload.
