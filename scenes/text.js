/* scenes/text.js: BPE and tokenizer (5), embeddings (6), attention (7), Transformer (8), sampling and thinking (9). */
(function () {
  const { E, G, T, box, arrow, dot, along, lerp, sub, fmt, vcol, pcol, seeded, charW } = Scenes.h;
  const vis = (s) => s.replace(/ /g, '·');

  // ---------- 5a. Byte Pair Encoding, merge by merge ----------
  Scenes.def('bpe', {
    title: 'Animation: how BPE builds a vocabulary',
    viewBox: '0 0 720 300',
    note: 'The training text has four words. The number is how often each word occurs. This is the same algorithm that real tokenizers use, on a very small sample.',
    build(S) {
      const svg = S.svg;
      const corpus = [['low', 5], ['lower', 2], ['newest', 6], ['widest', 3]];
      const MAX = 7;
      T(svg, 20, 28, 'Training text (as tokens)', 'sc-cap', 'start');
      T(svg, 520, 28, 'Learned merges', 'sc-cap', 'start');
      E(svg, 'line', { x1: 500, y1: 14, x2: 500, y2: 290, class: 'sc-axis' });
      const rowsG = G(svg), mergesG = G(svg);
      const vocabT = T(svg, 20, 285, '', 'sc-small', 'start');
      let words, merges, best;
      const CW = 9.4; // 15px mono
      function layout(hl) {
        rowsG.textContent = '';
        words.forEach((wd, r) => {
          const y = 50 + r * 52;
          T(rowsG, 30, y + 22, '×' + corpus[r][1], 'sc-small', 'middle');
          let x = 60;
          wd.forEach((tk, i) => {
            const w = tk.length * CW + 14;
            const isHl = hl && i < wd.length - 1 && wd[i] === hl[0] && wd[i + 1] === hl[1];
            const isHl2 = hl && i > 0 && wd[i - 1] === hl[0] && wd[i] === hl[1] && !(i > 1 && wd[i - 2] === hl[0] && wd[i - 1] === hl[1] && false);
            const g = G(rowsG, { class: 'tokchip' + (isHl || isHl2 ? ' hl' : '') + (tk.length > 1 ? ' merged' : '') });
            E(g, 'rect', { x, y, width: w, height: 32, rx: 6 });
            T(g, x + w / 2, y + 21, tk, 'sc-mono15');
            x += w + 6;
          });
        });
        const vocab = new Set(); words.flat().forEach((t) => vocab.add(t));
        vocabT.textContent = `Tokens in the text now: ${words.reduce((s, w, i) => s + w.length * corpus[i][1], 0)}  ·  vocabulary so far: ${26 + merges.length} entries (26 letters + ${merges.length} merges)`;
      }
      function drawMerges(n) {
        mergesG.textContent = '';
        merges.slice(0, n).forEach(([a, b, c], i) => {
          const y = 56 + i * 30;
          T(mergesG, 520, y, `${i + 1}.`, 'sc-small', 'start');
          T(mergesG, 545, y, `${a} + ${b} → ${a + b}`, 'sc-mono', 'start');
          T(mergesG, 700, y, `${c}×`, 'sc-small', 'end');
        });
      }
      function countPairs() {
        const m = new Map();
        words.forEach((wd, r) => { for (let i = 0; i < wd.length - 1; i++) { const k = wd[i] + '\u0000' + wd[i + 1]; m.set(k, (m.get(k) || 0) + corpus[r][1]); } });
        let bk = null, bc = 0;
        for (const [k, c] of m) if (c > bc) { bk = k; bc = c; }
        return bk ? [...bk.split('\u0000'), bc] : null;
      }
      function apply([a, b]) {
        words = words.map((wd) => { const o = []; for (let i = 0; i < wd.length; i++) { if (i < wd.length - 1 && wd[i] === a && wd[i + 1] === b) { o.push(a + b); i++; } else o.push(wd[i]); } return o; });
      }
      function reset() { words = corpus.map(([w]) => w.split('')); merges = []; layout(); drawMerges(0); }
      reset();
      return {
        reset,
        steps() {
          if (merges.length >= MAX || !(best = countPairs())) {
            return [{ label: 'done', dur: 300, hold: 3500,
              say: `After ${merges.length} merges, frequent words such as "newest" and "low" are single tokens. A real tokenizer does tens of thousands of merges on a very large text sample.`,
            }, { label: 'restart', dur: 300, hold: 300, say: 'Start again from single letters.', enter: reset }];
          }
          const pair = best;
          return [
            { label: `merge ${merges.length + 1} · count`, dur: 700, hold: 1500,
              say: `Count every pair of neighbor tokens. The most frequent pair is <code>${pair[0]}</code> + <code>${pair[1]}</code>: it occurs <strong>${pair[2]}</strong> times.`,
              enter() { layout(pair); } },
            { label: 'merge', dur: 600, hold: 1400,
              say: `Add <code>${pair[0] + pair[1]}</code> to the vocabulary as a new token, and replace every <code>${pair[0]} ${pair[1]}</code> with it.`,
              enter() { apply(pair); merges.push(pair); layout(); drawMerges(merges.length); rowsG.querySelectorAll('.merged').forEach((g) => g.classList.add('pop')); } },
          ];
        },
      };
    },
  });

  // ---------- 5b. A toy tokenizer (type text) ----------
  Scenes.def('tokenizer', {
    title: 'Interactive: a toy tokenizer',
    viewBox: '0 0 720 10',
    bar: false,
    controls: '<input type="text" class="scene-input" value="Tokenization is surprisingly unbelievable for transformers!" data-in><div class="tok-chips" data-out></div>',
    note: 'This toy uses a small hand-made vocabulary. A real tokenizer gives different pieces and IDs. The idea is the same: common pieces become one token, and rare words become several tokens.',
    build(S) {
      S.svg.style.display = 'none';
      const input = S.q('[data-in]'), out = S.q('[data-out]');
      const pieces = ['token', 'ization', 'ize', 'trans', 'form', 'former', 'surpris', 'ingly', 'ing', 'ly', 'un', 'believ', 'able', 'tion', 'ation', 'ed', 'er', 'ers', 'est', 're', 'pre', 'model', 'learn', 'neur', 'al', 'net', 'work', 'attent', 'ion', 'straw', 'berry'];
      const whole = new Set(['the', 'is', 'for', 'and', 'of', 'a', 'to', 'in', 'it', 'cat', 'sat', 'on', 'mat', 'hello', 'world', 'how', 'are', 'you', 'what', 'this', 'that', 'with', 'large', 'language', 'model', 'models']);
      const sorted = [...new Set(pieces)].sort((a, b) => b.length - a.length);
      const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) % 99991; return h; };
      function splitWord(word) {
        const lower = word.toLowerCase();
        if (whole.has(lower)) return [word];
        const res = []; let i = 0;
        while (i < word.length) {
          const rest = lower.slice(i);
          const p = sorted.find((p) => rest.startsWith(p));
          const len = p ? p.length : Math.min(3, rest.length);
          res.push(word.slice(i, i + len)); i += len;
        }
        return res;
      }
      function tokenize(text) {
        const parts = text.match(/ ?[A-Za-z]+| ?[0-9]{1,3}| ?[^\sA-Za-z0-9]|\s+/g) || [];
        const toks = [];
        parts.forEach((p) => { const m = p.match(/^( ?)([A-Za-z]+)$/); if (m) { const sub = splitWord(m[2]); sub[0] = m[1] + sub[0]; toks.push(...sub); } else toks.push(p); });
        return toks;
      }
      function render() {
        const toks = tokenize(input.value);
        out.innerHTML = toks.map((t, i) => `<span class="tok-chip c${i % 6}">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/ /g, '·')}<small>${hash(t)}</small></span>`).join('');
        const words = (input.value.match(/\S+/g) || []).length;
        S.say(`${input.value.length} characters · ${words} words · <strong>${toks.length} tokens</strong>. A dot (·) marks a space. The small number is the token ID.`);
      }
      input.addEventListener('input', render);
      render();
      return {};
    },
  });

  // ---------- 6. Embeddings: training moves the points ----------
  Scenes.def('embed', {
    title: 'Animation: embeddings during training (2 of 4,096 dimensions)',
    viewBox: '0 0 720 340',
    legend: '<span class="lg c1">animals</span><span class="lg c2">fruit</span><span class="lg c3">people and royalty</span>',
    build(S) {
      const svg = S.svg;
      const W = [
        ['cat', 110, 90, 1], ['dog', 160, 120, 1], ['kitten', 95, 150, 1], ['horse', 185, 70, 1], ['puppy', 150, 175, 1],
        ['apple', 520, 265, 2], ['banana', 585, 290, 2], ['pear', 500, 305, 2], ['cherry', 600, 245, 2],
        ['man', 400, 70, 3], ['woman', 400, 170, 3], ['king', 580, 50, 3], ['queen', 580, 150, 3],
      ];
      E(svg, 'rect', { x: 1, y: 1, width: 718, height: 338, rx: 10, class: 'sc-plot' });
      const lines = G(svg), pts = G(svg), extra = G(svg);
      const rnd = seeded(7);
      let start;
      const P = W.map(([w, fx, fy, grp]) => {
        const g = G(pts);
        const c = E(g, 'circle', { r: 6, class: 'sc-pt' });
        const t = T(g, 10, 4, w, 'sc-ptlabel', 'start');
        return { w, fx, fy, grp, g, c, t, x: 0, y: 0 };
      });
      const groupLbl = [[140, 220, 'animals'], [560, 215, 'fruit'], [490, 110, 'people']].map(([x, y, s]) => T(svg, x, y, s, 'sc-grouplbl'));
      const a1 = E(lines, 'line', { class: 'sc-rel', 'marker-end': 'url(#scArrow)' });
      const a2 = E(lines, 'line', { class: 'sc-rel', 'marker-end': 'url(#scArrow)' });
      const ghost = E(extra, 'line', { class: 'sc-rel ghost', 'marker-end': 'url(#scArrow)' });
      const ring = E(extra, 'circle', { r: 18, class: 'sc-ring', cx: 580, cy: 150, opacity: 0 });
      function scatter() { start = P.map(() => [40 + rnd() * 640, 30 + rnd() * 280]); }
      function place(t, jitter) {
        P.forEach((p, i) => {
          const j = jitter ? (1 - t) * 18 : 0;
          p.x = lerp(start[i][0], p.fx, t) + (jitter ? Math.sin(t * 40 + i) * j : 0);
          p.y = lerp(start[i][1], p.fy, t) + (jitter ? Math.cos(t * 37 + i * 2) * j : 0);
          p.g.setAttribute('transform', `translate(${p.x},${p.y})`);
          p.c.setAttribute('class', 'sc-pt' + (t > 0.5 ? ' g' + p.grp : ''));
          p.c.style.opacity = 1;
        });
        groupLbl.forEach((l) => (l.style.opacity = sub(t, 0.7, 1)));
      }
      function line(l, x1, y1, x2, y2, t) {
        l.setAttribute('x1', x1); l.setAttribute('y1', y1);
        l.setAttribute('x2', lerp(x1, x2, t)); l.setAttribute('y2', lerp(y1, y2, t));
        l.setAttribute('opacity', t > 0 ? 1 : 0);
      }
      function hideRel() { [a1, a2, ghost].forEach((l) => l.setAttribute('opacity', 0)); ring.setAttribute('opacity', 0); }
      function reset() { scatter(); place(0); hideRel(); }
      reset();
      return {
        reset,
        steps() {
          return [
            { label: 'step 0', dur: 900, hold: 1800, say: 'Before training, every embedding is a list of <strong>random</strong> numbers. Similar words are not near each other.',
              enter() { hideRel(); const old = P.map((p) => [p.x, p.y]); scatter(); const target = start; start = old; this._t = target; },
              frame(e) { P.forEach((p, i) => { p.x = lerp(start[i][0], this._t[i][0], e); p.y = lerp(start[i][1], this._t[i][1], e); p.g.setAttribute('transform', `translate(${p.x},${p.y})`); p.c.setAttribute('class', 'sc-pt'); }); groupLbl.forEach((l) => (l.style.opacity = 0)); if (e >= 1) start = this._t; } },
            { label: 'training', dur: 4200, hold: 1400, say: 'Training changes the vectors a little at each step. Words that occur in similar contexts move closer together. Groups appear.',
              frame(e, t) { place(e, true); } },
            { label: 'directions', dur: 1400, hold: 2200, say: 'Some relations become <strong>directions</strong>. The step from "man" to "woman" is almost the same as the step from "king" to "queen".',
              frame(e) { line(a1, 400, 78, 400, 160, e); line(a2, 580, 58, 580, 140, e); } },
            { label: 'arithmetic', dur: 1800, hold: 2600, say: 'So you can calculate with meaning: <strong>king − man + woman</strong> lands near <strong>queen</strong>. Real embeddings are less tidy than this picture.',
              frame(e, t) { const k = sub(t, 0, 0.6); line(ghost, lerp(400, 580, k), lerp(78, 58, k), lerp(400, 580, k), lerp(160, 140, k), 1); ring.setAttribute('opacity', sub(t, 0.6, 1)); } },
          ];
        },
      };
    },
  });

  // ---------- 7. Attention: scores, softmax, mix ----------
  Scenes.def('attention', {
    title: 'Animation: what one token attends to (click any word)',
    viewBox: '0 0 720 250',
    legend: '<span>Arc width = attention weight. Gray words come later. The causal mask hides them from the model. The weights are an illustration, not values from a real model.</span>',
    build(S) {
      const svg = S.svg;
      const words = ['The', 'animal', 'did', 'not', 'cross', 'the', 'street', 'because', 'it', 'was', 'too', 'tired'];
      const special = {
        8: { 1: 0.62, 0: 0.06, 6: 0.12, 8: 0.1, 7: 0.1 },
        11: { 8: 0.34, 1: 0.38, 10: 0.12, 9: 0.08, 11: 0.08 },
        4: { 1: 0.45, 3: 0.2, 2: 0.15, 4: 0.2 },
        6: { 5: 0.35, 4: 0.4, 6: 0.25 },
        3: { 2: 0.6, 3: 0.4 },
      };
      const weightsFor = (q) => special[q] || (q === 0 ? { 0: 1 } : q === 1 ? { 0: 0.45, 1: 0.55 } : { [q]: 0.5, [q - 1]: 0.3, 0: 0.2 });
      const why = { 8: '"it" refers to the animal', 11: '"tired" describes "it", which is the animal', 4: 'the animal is the one that crosses', 6: '"street" is the object of "cross"', 3: '"not" belongs to "did"' };
      const CW = 9.4;
      let x = 20; const pos = words.map((w) => { const wd = w.length * CW + 18; const p = { x, w: wd, cx: x + wd / 2 }; x += wd + 8; return p; });
      const scale = 680 / (x - 8);
      pos.forEach((p) => { p.x = 20 + (p.x - 20) * scale; p.w *= scale; p.cx = p.x + p.w / 2; });
      const arcsG = G(svg), wordsG = G(svg);
      const wEls = words.map((w, i) => {
        const g = G(wordsG, { class: 'attn-w', 'data-i': i, style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': `Show what "${w}" attends to` });
        const r = E(g, 'rect', { x: pos[i].x, y: 165, width: pos[i].w, height: 34, rx: 7, class: 'sc-chip' });
        T(g, pos[i].cx, 187, w, 'sc-mono');
        const n = T(g, pos[i].cx, 220, '', 'sc-small');
        return { g, r, n };
      });
      const arcs = words.map((w, i) => E(arcsG, 'path', { class: 'sc-arc', fill: 'none' }));
      let q = 8, mode = 0, flow = 0;
      const order = [8, 11, 4, 6];
      let oi = 0;
      function arcPath(i) {
        const a = pos[i].cx, b = pos[q].cx;
        if (i === q) return `M${a - 8} 163 C${a - 22} 120 ${a + 22} 120 ${a + 8} 163`;
        const h = 30 + Math.abs(b - a) * 0.28;
        return `M${a} 163 C${a} ${163 - h} ${b} ${163 - h} ${b} 163`;
      }
      function draw(e) {
        const wq = weightsFor(q);
        words.forEach((w, i) => {
          const masked = i > q, wt = wq[i] || 0;
          const el = wEls[i];
          el.g.style.opacity = masked ? 0.35 : 1;
          el.r.classList.toggle('on', i === q);
          el.r.style.fill = masked || mode < 2 ? '' : pcol(wt * e * 1.3);
          const score = wt > 0 ? Math.log(wt) + 3 : -1.5;
          if (masked) el.n.textContent = 'masked';
          else if (mode === 0) el.n.textContent = 'score ' + score.toFixed(1);
          else el.n.textContent = Math.round(wt * 100) + '%';
          const a = arcs[i];
          if (masked) { a.setAttribute('d', ''); return; }
          a.setAttribute('d', arcPath(i));
          const width = mode === 0 ? 1.5 : 1 + wt * 14 * (mode === 1 ? e : 1);
          a.style.strokeWidth = width;
          a.style.opacity = mode === 0 ? 0.35 * e : 0.35 + wt * 0.65;
          a.classList.toggle('flow', mode === 2);
        });
      }
      function setQ(i) { q = i; mode = 0; draw(1); }
      function pick(g) {
        const i = +g.dataset.i; const at = order.indexOf(i); oi = at >= 0 ? at : 0;
        custom = i; S.restart();
      }
      svg.addEventListener('click', (e) => { const g = e.target.closest('.attn-w'); if (g) pick(g); });
      svg.addEventListener('keydown', (e) => {
        const g = e.target.closest('.attn-w');
        if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g); }
      });
      let custom = null;
      return {
        reset() { mode = 0; draw(1); },
        steps() {
          const qi = custom != null ? custom : order[oi % order.length];
          custom = null; oi++;
          const wq = weightsFor(qi);
          const top = Object.entries(wq).filter(([i]) => +i !== qi).sort((a, b) => b[1] - a[1])[0];
          return [
            { label: `query "${words[qi]}" · scores`, dur: 900, hold: 1900,
              say: `Query token: <strong>"${words[qi]}"</strong>. The model compares its <em>query</em> with the <em>key</em> of every token up to this one. Each dot product gives a <strong>score</strong>.`,
              enter() { setQ(qi); }, frame(e) { mode = 0; draw(e); } },
            { label: 'softmax', dur: 900, hold: 1900,
              say: 'Softmax changes the scores into <strong>weights</strong> that add up to 100%. A higher score gets a much larger share.',
              frame(e) { mode = 1; draw(e); } },
            { label: 'mix the values', dur: 1200, hold: 2600,
              say: top
                ? `Each token sends its <em>value</em> along its arc. The output for "${words[qi]}" is the weighted mix, mostly from <strong>"${words[top[0]]}"</strong>${why[qi] ? ': ' + why[qi] : ''}.`
                : `"${words[qi]}" is the first token, so it can only attend to itself.`,
              frame(e) { mode = 2; draw(e); } },
          ];
        },
        tick(dt) {
          flow = (flow - dt * 0.04) % 20;
          arcs.forEach((a) => (a.style.strokeDashoffset = flow));
        },
      };
    },
  });

  // ---------- 8. The Transformer: vectors move up the residual stream ----------
  Scenes.def('transformer', {
    title: 'Animation: three tokens go up through the Transformer',
    viewBox: '0 0 720 470',
    legend: '<span>Each colored strip is the vector of one token (6 of its thousands of numbers). <span class="lg pos">positive</span> <span class="lg neg">negative</span></span>',
    build(S) {
      const svg = S.svg;
      const toks = ['The', ' cat', ' sat'];
      const LX = [230, 360, 490];
      const rows = { emb: 420, a1: 340, m1: 280, a2: 200, m2: 140, out: 60 };
      const bands = [
        ['emb', 'Embedding + position'], ['a1', 'Attention'], ['m1', 'Feed-forward (MLP)'], ['a2', 'Attention'], ['m2', 'Feed-forward (MLP)'],
      ];
      bands.forEach(([k, lbl]) => {
        E(svg, 'rect', { x: 160, y: rows[k] - 24, width: 400, height: 48, rx: 10, class: 'sc-band' + (k[0] === 'a' ? ' att' : k[0] === 'm' ? ' mlp' : '') });
        T(svg, 150, rows[k] + 5, lbl, 'sc-small', 'end');
      });
      E(svg, 'path', { d: `M570 ${rows.a1 + 30} V${rows.m1 - 30}`, class: 'sc-bracket' }); T(svg, 582, (rows.a1 + rows.m1) / 2 + 4, 'Block 1', 'sc-cap', 'start');
      E(svg, 'path', { d: `M570 ${rows.a2 + 30} V${rows.m2 - 30}`, class: 'sc-bracket' }); T(svg, 582, (rows.a2 + rows.m2) / 2 + 4, 'Block 2', 'sc-cap', 'start');
      T(svg, 582, 104, '… × N blocks', 'sc-small', 'start');
      LX.forEach((x, i) => {
        E(svg, 'line', { x1: x, y1: 450, x2: x, y2: 80, class: 'sc-stream' });
        T(svg, x, 466, vis(toks[i]), 'sc-mono');
      });
      T(svg, 640, 466, 'residual stream ↑', 'sc-small');
      const attG = G(svg);
      const attPaths = [];
      for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) if (i !== j) attPaths.push([j, i]);
      function makeAtt(row) {
        return attPaths.map(([j, i]) => E(attG, 'path', { d: `M${LX[j]} ${row + 8} Q${(LX[i] + LX[j]) / 2} ${row - 26 - (i - j) * 10} ${LX[i]} ${row - 8}`, class: 'sc-arc flow', opacity: 0 }));
      }
      const att1 = makeAtt(rows.a1), att2 = makeAtt(rows.a2);
      const plus = LX.map((x) => T(svg, x + 52, 0, '+', 'sc-plus'));
      const strips = LX.map(() => {
        const g = G(svg);
        const cells = [];
        for (let k = 0; k < 6; k++) cells.push(E(g, 'rect', { x: -42 + k * 14, y: -8, width: 13, height: 16, rx: 2, class: 'sc-cell' }));
        E(g, 'rect', { x: -43, y: -9, width: 86, height: 18, rx: 3, class: 'sc-cellframe' });
        return { g, cells };
      });
      const outG = G(svg);
      const logits = [[' on', 0.52], [' down', 0.21], [' there', 0.12], [' still', 0.08]];
      const rnd = seeded(11);
      const base = LX.map(() => Array.from({ length: 6 }, () => rnd() * 2 - 1));
      const deltas = ['a1', 'm1', 'a2', 'm2'].map(() => LX.map(() => Array.from({ length: 6 }, () => (rnd() * 2 - 1) * 0.6)));
      let vec = base.map((v) => v.slice()), yPos = LX.map(() => rows.emb);
      function drawStrips() {
        strips.forEach((s, i) => { s.g.setAttribute('transform', `translate(${LX[i]},${yPos[i]})`); s.cells.forEach((c, k) => (c.style.fill = vcol(vec[i][k]))); });
      }
      function moveTo(from, to, dIdx, e, t) {
        yPos = LX.map(() => lerp(from, to, e));
        if (dIdx != null) {
          const k = sub(t, 0.5, 1);
          vec = vec.map((v, i) => v.map((x, j) => Math.max(-1, Math.min(1, this0[i][j] + deltas[dIdx][i][j] * k))));
          plus.forEach((p, i) => { p.setAttribute('y', to + 6); p.style.opacity = k > 0 && k < 1 ? 1 : 0; });
        }
        drawStrips();
      }
      let this0 = null;
      function showAtt(arr, o) { arr.forEach((p) => p.setAttribute('opacity', o)); }
      function drawOut(e) {
        outG.textContent = '';
        if (e <= 0) return;
        E(outG, 'path', { d: `M${LX[2]} ${rows.m2 - 12} V${rows.out + 30}`, class: 'sc-edge', 'marker-end': 'url(#scArrow)' });
        T(outG, LX[2] - 60, rows.out + 34, 'output layer', 'sc-small', 'end');
        logits.forEach(([tk, p], i) => {
          const x = 300 + i * 90;
          const h = p * 80 * e;
          E(outG, 'rect', { x: x - 18, y: rows.out + 20 - h, width: 36, height: h, rx: 3, class: i === 0 ? 'sc-barpick' : 'sc-bar' });
          T(outG, x, rows.out + 36, vis(tk), 'sc-mono' + (i === 0 ? ' sc-acc' : ''));
        });
      }
      function reset() { vec = base.map((v) => v.slice()); yPos = LX.map(() => rows.emb); showAtt(att1, 0); showAtt(att2, 0); plus.forEach((p) => (p.style.opacity = 0)); drawOut(0); strips.forEach((s) => (s.g.style.opacity = 0)); drawStrips(); }
      reset();
      const stage = (lbl, say, from, to, dIdx, att, extra) => ({
        label: lbl, say, dur: 1500, hold: 2000,
        enter() { this0 = vec.map((v) => v.slice()); showAtt(att1, 0); showAtt(att2, 0); if (att) showAtt(att, 1); if (extra) extra(); },
        frame(e, t) { moveTo(from, to, dIdx, e, t); },
      });
      return {
        reset,
        steps() {
          return [
            { label: 'embedding', dur: 800, hold: 2000, say: 'Each token gets its vector from the embedding table. The model also adds position information. The vectors start at the bottom of the <strong>residual stream</strong>.',
              enter: reset, frame(e) { strips.forEach((s) => (s.g.style.opacity = e)); drawStrips(); } },
            stage('block 1 · attention', '<strong>Attention:</strong> each token reads from itself and from the earlier tokens. "sat" reads "The" and "cat". "The" can read only itself. The model <em>adds</em> the result to the vector.', rows.emb, rows.a1, 0, att1),
            stage('block 1 · feed-forward', '<strong>Feed-forward:</strong> each token is now processed alone by a small neural network. Its output is also added to the vector. The plus sign is the <strong>residual connection</strong>.', rows.a1, rows.m1, 1, null),
            stage('block 2 · attention', 'Block 2 does the same: attention, then feed-forward. Each block reads the stream and writes a small update to it.', rows.m1, rows.a2, 2, att2),
            stage('block 2 · feed-forward', 'A real model repeats this in dozens of blocks. The vectors collect more and more meaning from the context.', rows.a2, rows.m2, 3, null),
            { label: 'output', dur: 1200, hold: 3200, say: 'At the top, the <strong>output layer</strong> changes the vector of the <em>last</em> token into a score for every token in the vocabulary. Softmax makes them probabilities. " on" is the most probable next token.',
              enter() { showAtt(att2, 0); }, frame(e) { drawOut(e); } },
          ];
        },
      };
    },
  });

  // ---------- 9. Sampling with temperature and top-k ----------
  Scenes.def('sampling', {
    title: 'Animation: temperature, top-k, and the random pick',
    viewBox: '0 0 720 330',
    controls: `
      <div class="ctl-row">
        <label>temperature <input type="range" min="0.05" max="2.5" step="0.05" value="1" data-k="t"><span class="val" data-v="t"></span></label>
        <label>top-k <input type="range" min="1" max="8" step="1" value="8" data-k="k"><span class="val" data-v="k"></span></label>
      </div>`,
    note: 'This example uses invented logits. Set the temperature to 0.05: the pick is always "mat". Set it to 2.5: unlikely tokens appear. Set top-k to 3: only three tokens can win.',
    build(S) {
      const svg = S.svg;
      const tokens = ['mat', 'floor', 'sofa', 'bed', 'roof', 'keyboard', 'moon', 'banana'];
      const logits = [4.0, 2.8, 2.5, 2.2, 1.2, 0.8, -0.5, -1.5];
      const tIn = S.q('[data-k="t"]'), kIn = S.q('[data-k="k"]');
      T(svg, 20, 24, 'The cat sat on the', 'sc-mono sc-big', 'start');
      const pickT = T(svg, 222, 24, '___', 'sc-mono sc-big sc-acc', 'start');
      T(svg, 20, 56, 'The probabilities as one line from 0 to 1. A random number picks a point on it:', 'sc-small', 'start');
      const stripG = G(svg);
      const needle = G(svg, { opacity: 0 });
      E(needle, 'path', { d: 'M0 -14 L-7 -26 L7 -26 Z', class: 'sc-needle' });
      E(needle, 'line', { x1: 0, y1: -14, x2: 0, y2: 34, class: 'sc-needleline' });
      const barsG = G(svg);
      const histG = G(svg);
      T(svg, 470, 132, 'Last 20 picks', 'sc-cap', 'start');
      let picked = null, history = [], needleX = 0;
      function probs() {
        const t = parseFloat(tIn.value), k = parseInt(kIn.value, 10);
        const order = logits.map((l, i) => i).sort((a, b) => logits[b] - logits[a]);
        const keep = new Set(order.slice(0, k));
        const ex = logits.map((l, i) => (keep.has(i) ? Math.exp(l / t) : 0));
        const sum = ex.reduce((a, b) => a + b, 0);
        return ex.map((e) => e / sum);
      }
      function render() {
        S.q('[data-v="t"]').textContent = parseFloat(tIn.value).toFixed(2);
        S.q('[data-v="k"]').textContent = kIn.value;
        const p = probs();
        stripG.textContent = '';
        let x = 20;
        p.forEach((v, i) => {
          const w = v * 680;
          if (w < 0.5) return;
          const r = E(stripG, 'rect', { x, y: 70, width: w, height: 34, class: 'sc-seg' + (picked === i ? ' pick' : '') });
          r.style.fill = i % 2 ? pcol(0.35) : pcol(0.6);
          if (picked === i) r.style.fill = 'var(--pos)';
          if (w > 44) T(stripG, x + w / 2, 92, tokens[i], 'sc-mono sc-ink');
          x += w;
        });
        barsG.textContent = '';
        tokens.forEach((tk, i) => {
          const y = 132 + i * 24;
          T(barsG, 100, y + 13, tk, 'sc-mono' + (picked === i ? ' sc-acc' : ''), 'end');
          E(barsG, 'rect', { x: 110, y: y + 2, width: 260, height: 15, rx: 3, class: 'sc-track' });
          const r = E(barsG, 'rect', { x: 110, y: y + 2, width: 260 * p[i], height: 15, rx: 3, class: picked === i ? 'sc-barpick' : 'sc-bar' });
          T(barsG, 380, y + 14, p[i] < 0.0005 ? '0%' : (p[i] * 100).toFixed(1) + '%', 'sc-small', 'start');
        });
        histG.textContent = '';
        history.slice(-20).forEach((i, n) => {
          const col = n % 4, row = Math.floor(n / 4);
          const x = 470 + col * 60, y = 146 + row * 30;
          E(histG, 'rect', { x, y, width: 56, height: 24, rx: 5, class: 'sc-chip' + (i === 0 ? '' : ' on') });
          T(histG, x + 28, y + 16, tokens[i], 'sc-small sc-ink2');
        });
      }
      S.root.addEventListener('input', () => { picked = null; history = []; pickT.textContent = '___'; render(); });
      render();
      return {
        reset() { picked = null; history = []; pickT.textContent = '___'; needle.setAttribute('opacity', 0); render(); },
        steps() {
          const p = probs();
          let r = Math.random(), i = 0;
          const rx = r;
          for (; i < p.length - 1; i++) { r -= p[i]; if (r <= 0) break; }
          while (p[i] === 0 && i > 0) i--;
          const pct = (p[i] * 100).toFixed(1);
          return [{
            label: `sample ${history.length + 1}`,
            dur: 900, hold: history.length < 3 ? 1800 : 700,
            say: `The random number is ${rx.toFixed(2)}. It lands on <strong>"${tokens[i]}"</strong>, which has a probability of ${pct}%. ${p[i] > 0.9 ? 'At this temperature the top token almost always wins.' : p[i] < 0.1 ? 'A less probable token won this time.' : ''}`,
            enter() { picked = null; render(); },
            frame(e, t) {
              needle.setAttribute('opacity', 1);
              needleX = 20 + rx * 680;
              needle.setAttribute('transform', `translate(${needleX},${lerp(20, 70, e)})`);
              if (t >= 1) { picked = i; history.push(i); pickT.textContent = tokens[i]; render(); }
            },
          }];
        },
      };
    },
  });
  // ---------- 9. A reasoning model thinks before the answer ----------
  Scenes.def('thinking', {
    title: 'Animation: a normal model and a reasoning model',
    viewBox: '0 0 720 330',
    note: 'The token split and the wrong guess are illustrative. Real thinking is often much longer: hundreds or thousands of tokens.',
    build(S) {
      const svg = S.svg;
      const Q = '47 × 38 =';
      // row A: a normal model answers at once
      T(svg, 20, 28, 'Normal model', 'sc-cap', 'start');
      E(svg, 'rect', { x: 20, y: 38, width: 112, height: 30, rx: 6, class: 'sc-chip' });
      T(svg, 76, 58, Q, 'sc-mono', 'middle');
      const ansA = G(svg);
      // row B: a reasoning model writes thinking first
      T(svg, 20, 108, 'Reasoning model', 'sc-cap', 'start');
      E(svg, 'rect', { x: 20, y: 118, width: 112, height: 30, rx: 6, class: 'sc-chip' });
      T(svg, 76, 138, Q, 'sc-mono', 'middle');
      const thinkG = G(svg);
      const thinkBox = E(thinkG, 'rect', { x: 150, y: 118, width: 400, height: 118, rx: 8, class: 'sc-chip', 'stroke-dasharray': '5 4' });
      const thinkLbl = T(thinkG, 160, 134, 'thinking', 'sc-small', 'start');
      const lines = [
        ['47', ' ×', ' 38', ' =', ' 47', ' ×', ' 40', ' −', ' 47', ' ×', ' 2'],
        [' =', ' 1880', ' −', ' 94'],
        [' =', ' 1786'],
        ['Check', ':', ' 1786', ' /', ' 38', ' =', ' 47', ' ✓'],
      ];
      const ALL = lines.reduce((n, l) => n + l.length, 0);
      const FIRST3 = ALL - lines[3].length;
      const lineT = lines.map((_, i) => T(thinkG, 162, 158 + i * 22, '', 'sc-mono', 'start'));
      const ansB = G(svg);
      // output token meters: one forward pass for each output token
      const MAXT = 30, BW = 420;
      T(svg, 20, 268, 'Output tokens (one forward pass each)', 'sc-cap', 'start');
      T(svg, 20, 292, 'normal', 'sc-small', 'start');
      T(svg, 20, 314, 'reasoning', 'sc-small', 'start');
      E(svg, 'rect', { x: 90, y: 283, width: BW, height: 12, rx: 4, class: 'sc-track' });
      E(svg, 'rect', { x: 90, y: 305, width: BW, height: 12, rx: 4, class: 'sc-track' });
      const barA = E(svg, 'rect', { x: 90, y: 283, width: 0, height: 12, rx: 4, class: 'sc-bar' });
      const barB = E(svg, 'rect', { x: 90, y: 305, width: 0, height: 12, rx: 4, class: 'sc-bar' });
      const nA = T(svg, 520, 293, '', 'sc-small', 'start');
      const nB = T(svg, 520, 315, '', 'sc-small', 'start');

      let shown = [0, 0, 0, 0], aTok = 0, bAns = 0;
      const thinkCount = () => shown.reduce((s, k) => s + k, 0);
      function answer(g, x, y, txt, mark, markCls, k) {
        g.textContent = '';
        if (!k) return;
        E(g, 'rect', { x, y, width: 70, height: 30, rx: 6, class: 'sc-chip on' });
        T(g, x + 35, y + 20, k === 1 ? txt.slice(0, 2) : txt, 'sc-mono', 'middle');
        if (mark && k === 2) T(g, x + 82, y + 20, mark, markCls, 'start');
      }
      function draw() {
        lineT.forEach((t, i) => { t.textContent = lines[i].slice(0, shown[i]).join(''); });
        answer(ansA, 150, 38, '1776', '✗ a guess: wrong', 'sc-lbl', aTok);
        answer(ansB, 568, 118, '1786', '✓', 'sc-acc', bAns);
        const a = aTok, b = thinkCount() + bAns;
        barA.setAttribute('width', (BW * a) / MAXT); barB.setAttribute('width', (BW * b) / MAXT);
        nA.textContent = a ? `${a} tokens` : ''; nB.textContent = b ? `${b} tokens` : '';
      }
      function reset() {
        shown = [0, 0, 0, 0]; aTok = 0; bAns = 0;
        thinkG.setAttribute('opacity', 1); thinkLbl.textContent = 'thinking';
        barB.setAttribute('class', 'sc-bar'); draw();
      }
      // reveal the tokens of some thinking lines over the step progress
      function stream(idx, e) {
        const total = idx.reduce((s, i) => s + lines[i].length, 0);
        let n = Math.floor(e * total + 1e-6);
        idx.forEach((i) => { const k = Math.min(lines[i].length, n); shown[i] = k; n -= k; });
        draw();
      }
      reset();
      return {
        reset,
        steps() {
          return [
            { label: 'the question', dur: 300, hold: 1800, enter: reset, say: 'Two models get the same question. Both use the same loop: predict a token, append it, repeat.' },
            {
              label: 'normal model', dur: 900, hold: 2600,
              say: 'The normal model starts the answer at once. It has one forward pass for each digit, so it must guess the result. Here the guess is wrong.',
              frame(e) { aTok = e < 0.4 ? 1 : 2; draw(); },
            },
            {
              label: 'thinking', dur: 3000, hold: 2200,
              say: 'The reasoning model first writes <strong>thinking</strong>. These are ordinary tokens. It splits the problem into small steps that it can calculate.',
              frame(e) { stream([0, 1, 2], e); },
            },
            {
              label: 'checking', dur: 1500, hold: 2200,
              say: 'It checks its own result. Each thinking token gives one more forward pass, and later tokens can attend to the earlier results.',
              frame(e) { stream([0, 1, 2, 3], (FIRST3 + e * lines[3].length) / ALL); },
            },
            {
              label: 'answer', dur: 700, hold: 2200,
              say: 'Now it writes the answer. The answer attends to the result in the thinking, so it is correct.',
              frame(e) { bAns = e < 0.5 ? 1 : 2; draw(); },
            },
            {
              label: 'the cost', dur: 600, hold: 3000,
              say: () => `The cost: ${thinkCount() + 2} output tokens instead of 2. More tokens give more calculation, but the answer is slower and more expensive.`,
              enter() { barB.setAttribute('class', 'sc-barpick'); },
            },
            {
              label: 'what you see', dur: 900, hold: 3400,
              say: 'You pay for all thinking tokens as output tokens. The API shows only a summary of the thinking, or no text. The answer is what the user sees.',
              frame(e) { thinkG.setAttribute('opacity', 1 - 0.55 * e); if (e > 0.5) thinkLbl.textContent = 'thinking: billed, the API shows a summary'; },
            },
          ];
        },
      };
    },
  });
})();
