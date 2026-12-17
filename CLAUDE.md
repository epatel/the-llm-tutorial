# The LLM tutorial

A single-page HTML tutorial that explains LLMs from neurons to agents (see `README.md` for the section list). It uses the same shell as the tutorials in `../tutorials/` (see `../tutorials/cards/tutorial-spa.md` and `../tutorials/cards/add-tutorial-section.md`), so that it can move into that collection later.

## Structure of `index.html`

- Inline `<style>`: the shared tutorial CSS, then a block marked `LLM tutorial: interactive widgets` with the widget styles.
- `theme.js` (local copy) sets all color variables. The page uses `<html data-theme-name="llm">`. The `llm` accent is coral.
- Inline `<script>`, in this order:
  1. `escapeHTML`, `tooltips`, `applyTooltips`, `codeBlock(lang, code)`, `mermaidBlock(src)`.
  2. `widgets` object and `initWidgets(root)`. A widget is `<div class="widget" data-widget="NAME">` in section HTML. `go()` calls `initWidgets` on the active section, and each widget initializes once. Current widgets: `neuron`, `descent`, `tokenizer`, `attention`, `sampling`.
  3. `const sections = [...]` with `{ num, title, short, html }` objects (0 to 18; 18 is the quiz).
  4. The shared navigation, quiz, and theme code (copied verbatim from the tutorials shell).

`codeBlock` languages: `python`, `json` (highlighted), `text` and `pseudo` (not highlighted, labels "Output" and "Pseudocode").

## Rules

- **Prose is Simplified Technical English (STE-flavored).** Follow `../tutorials/cards/ste-rewrite.md` and `../agent-skills/ste-writing/SKILL.md`: max 25 words per descriptive sentence, active voice, no phrasal verbs, no contractions, no semicolons, no em dashes in prose, American spelling, one name for one thing. Code blocks, `<code>`, `title:` and `short:` values are out of scope.
- Keep it `file://`-friendly: no `fetch`, no modules, no build step.
- Inside a section `html` template literal: write a literal `${` as `\${` and a backtick as `` \` ``. In Mermaid source, do not use `<` or `<br>` (the source goes through `innerHTML`). Give subgraphs an id: `subgraph ID[Title with spaces]`.
- Widget numbers are illustrative. Say so in the widget note. Do not present them as values from a real model.
- When you add or remove a section: renumber `num`, `title`, and the inner `<h1>`, update the static `SECTION 0 / N` placeholder, the cross-references ("section 12") in prose and glossary, the intro's part list, and the README table.
- Links to sibling tutorials use the live site `https://rpi5.memention.net/tutorials/...`. If the tutorial moves into `../tutorials/llm-tutorial/`, change them to relative links, load `../theme.js` instead of the local copy, add the `llm` accent to the shared `theme.js`, and add a landing-page card.

## Verify a change

```sh
# syntax check of the inline script
python3 -c "s=open('index.html').read(); open('/tmp/check.js','w').write(s[s.rindex('<script>')+8:s.rindex('</script>')])" && node --check /tmp/check.js
python3 -m http.server 8765   # then open http://localhost:8765/ and step through all sections
```

In the browser, check that every Mermaid diagram renders (no "Syntax error") and that each widget responds, in both dark and light themes.
