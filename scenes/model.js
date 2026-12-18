/* scenes/model.js: generation loop (1), neuron and network (2), gradient descent (3), backpropagation (4). */
(function () {
  const { E, G, T, box, arrow, dot, along, lerp, sub, fmt, vcol, pcol, charW } = Scenes.h;

  // ---------- 1. The generation loop ----------
  Scenes.def('loop', {
    title: 'Animation: how a model writes, one token at a time',
    viewBox: '0 0 720 330',
    build(S) {
      const svg = S.svg;
      const start = ['The', ' cat', ' sat', ' on', ' the'];
      const turns = [
        { pick: 0, c: [[' mat', 0.46], [' floor', 0.18], [' sofa', 0.14], [' bed', 0.12], [' roof', 0.10]] },
        { pick: 0, c: [[' and', 0.38], ['.', 0.31], [',', 0.17], [' all', 0.08], [' with', 0.06]] },
        { pick: 1, c: [[' slept', 0.41], [' purred', 0.22], [' looked', 0.17], [' waited', 0.12], [' fell', 0.08]] },
        { pick: 0, c: [['.', 0.72], [' all', 0.10], [' there', 0.08], [' again', 0.06], [' loudly', 0.04]] },
      ];
      const id = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) % 99991; return h; };

      // Boxes
      const bText = box(svg, 20, 20, 420, 70, 'Text so far');
      const bTok = box(svg, 480, 20, 220, 70, 'Tokenizer');
      const bModel = box(svg, 480, 125, 220, 95, 'Model (forward pass)');
      const bProb = box(svg, 230, 125, 210, 185, 'Next-token probabilities');
      const bSamp = box(svg, 20, 160, 170, 70, 'Sampler');
      // Arrows and the paths that the packets follow
      const paths = [
        'M440 55 H476', 'M590 90 V121', 'M480 172 H444', 'M230 195 H194', 'M105 160 V94',
      ].map((d) => arrow(svg, d));
      const chips = G(svg);
      const ids = T(svg, 590, 70, '', 'sc-mono sc-dim');
      const layers = [];
      for (let i = 0; i < 8; i++) layers.push(E(svg, 'rect', { x: 500 + i * 24, y: 152, width: 16, height: 54, rx: 3, class: 'sc-layer' }));
      const bars = G(svg);
      const sampTxt = T(svg, 105, 207, '', 'sc-mono sc-big');
      const pkt = dot(svg, 'sc-dot', 7);
      const flyG = G(svg, { opacity: 0 });
      E(flyG, 'rect', { x: -30, y: -12, width: 60, height: 24, rx: 6, class: 'sc-chip on' });
      const flyT = T(flyG, 0, 5, '', 'sc-mono');

      let text = start.slice(), turn = 0;

      function drawChips(extraAlpha) {
        chips.textContent = '';
        let x = 34;
        text.forEach((tk, i) => {
          const w = tk.length * charW + 10;
          const isNew = i >= start.length;
          E(chips, 'rect', { x, y: 46, width: w, height: 28, rx: 6, class: 'sc-chip' + (isNew ? ' on' : ''), opacity: i === text.length - 1 && extraAlpha != null ? extraAlpha : 1 });
          T(chips, x + w / 2, 65, tk.replace(/ /g, '·'), 'sc-mono', 'middle');
          x += w + 4;
        });
        return x;
      }
      function drawBars(c, grow, picked) {
        bars.textContent = '';
        c.forEach(([tk, p], i) => {
          const y = 160 + i * 28;
          T(bars, 300, y + 14, tk.replace(/ /g, '·'), 'sc-mono' + (i === picked ? ' sc-acc' : ''), 'end');
          E(bars, 'rect', { x: 308, y: y + 2, width: 110, height: 16, rx: 3, class: 'sc-track' });
          const r = E(bars, 'rect', { x: 308, y: y + 2, width: 110 * p * 1.6 * grow, height: 16, rx: 3 });
          r.style.fill = i === picked ? 'var(--pos)' : pcol(0.25 + p);
          T(bars, 424, y + 14, Math.round(p * 100) + '%', 'sc-small', 'start');
        });
      }
      function lightLayers(t) {
        layers.forEach((l, i) => l.classList.toggle('on', t > 0 && t < 1 && Math.abs(t * 8 - i - 0.5) < 1.2));
      }
      function highlight(b, on) { b.classList.toggle('active', on); }

      drawChips();
      drawBars(turns[0].c, 0);

      function cycle() {
        if (turn >= turns.length) {
          return [{
            label: 'done', say: 'The model writes an <em>end-of-turn</em> token after the period. The loop stops. The model wrote the full answer one token at a time.',
            dur: 200, hold: 3000,
            enter() { turn = 0; },
          }, {
            label: 'reset', say: 'The loop starts again from the prompt.', dur: 400, hold: 600,
            enter() { text = start.slice(); drawChips(); drawBars(turns[0].c, 0); sampTxt.textContent = ''; ids.textContent = ''; },
          }];
        }
        const tr = turns[turn];
        const pickTok = tr.c[tr.pick][0];
        return [
          {
            label: `token ${text.length + 1} · tokenize`,
            say: 'The harness sends the text so far to the <strong>tokenizer</strong>. The tokenizer changes the text into token IDs.',
            dur: 900,
            enter() { highlight(bTok, true); },
            frame(e, t) {
              along(pkt, paths[0], e);
              if (t >= 1) ids.textContent = text.slice(-4).map(id).join(' ');
            },
          },
          {
            label: 'forward pass',
            say: `The model runs one <strong>forward pass</strong> over all ${text.length} tokens. Each layer processes the tokens and sends the result to the next layer.`,
            dur: 1500,
            enter() { highlight(bTok, false); highlight(bModel, true); },
            frame(e, t) { along(pkt, paths[1], sub(t, 0, 0.2)); lightLayers(sub(t, 0.2, 1)); },
          },
          {
            label: 'probabilities',
            say: 'The output is one probability for <em>every</em> token in the vocabulary. The picture shows the five most probable tokens.',
            dur: 1000,
            enter() { highlight(bModel, false); highlight(bProb, true); },
            frame(e, t) { along(pkt, paths[2], sub(t, 0, 0.4)); drawBars(tr.c, sub(e, 0.3, 1)); },
          },
          {
            label: 'sample',
            say: tr.pick === 0
              ? `The <strong>sampler</strong> picks <code>${pickTok.replace(/ /g, '·')}</code>, the most probable token.`
              : `The sampler picks <code>${pickTok.replace(/ /g, '·')}</code>. It is <em>not</em> the most probable token. Sampling is random, so a less probable token can win.`,
            dur: 900,
            enter() { highlight(bProb, false); highlight(bSamp, true); drawBars(tr.c, 1, tr.pick); },
            frame(e, t) { along(pkt, paths[3], e); if (t >= 1) sampTxt.textContent = pickTok.replace(/ /g, '·'); },
          },
          {
            label: 'append',
            say: 'The harness appends the new token to the text. Then the loop starts again, with one more token as input.',
            dur: 1000,
            enter() { highlight(bSamp, false); flyT.textContent = pickTok.replace(/ /g, '·'); },
            frame(e, t) {
              along(flyG, paths[4], e);
              flyG.setAttribute('opacity', t >= 1 ? 0 : 1);
              if (t >= 1) { text.push(pickTok); drawChips(); sampTxt.textContent = ''; turn++; }
            },
          },
        ];
      }
      return {
        steps: cycle,
        reset() { text = start.slice(); turn = 0; drawChips(); drawBars(turns[0].c, 0); sampTxt.textContent = ''; ids.textContent = '';[bText, bTok, bModel, bProb, bSamp].forEach((b) => highlight(b, false)); },
      };
    },
  });

  // ---------- 2a. One neuron (sliders, continuous flow) ----------
  Scenes.def('neuron', {
    title: 'Interactive: one neuron',
    viewBox: '0 0 720 210',
    bar: false,
    controls: `
      <div class="ctl-grid">
        <label>x1 <input type="range" min="-2" max="2" step="0.1" value="1" data-k="x1"><span class="val" data-v="x1"></span></label>
        <label>w1 <input type="range" min="-2" max="2" step="0.1" value="0.8" data-k="w1"><span class="val" data-v="w1"></span></label>
        <label>x2 <input type="range" min="-2" max="2" step="0.1" value="0.5" data-k="x2"><span class="val" data-v="x2"></span></label>
        <label>w2 <input type="range" min="-2" max="2" step="0.1" value="-1.2" data-k="w2"><span class="val" data-v="w2"></span></label>
        <label>bias <input type="range" min="-2" max="2" step="0.1" value="0.3" data-k="b"><span class="val" data-v="b"></span></label>
        <label>activation <select data-k="act"><option value="relu">ReLU</option><option value="sigmoid">Sigmoid</option><option value="none">None (linear)</option></select></label>
      </div>`,
    legend: '<span class="lg pos">positive signal</span><span class="lg neg">negative signal</span><span>Line width = size of the weight. Speed of the dashes = size of the signal.</span>',
    build(S) {
      const svg = S.svg;
      const acts = { relu: (z) => Math.max(0, z), sigmoid: (z) => 1 / (1 + Math.exp(-z)), none: (z) => z };
      const e1 = E(svg, 'path', { d: 'M110 55 C200 55 250 105 330 105', class: 'sc-flow' });
      const e2 = E(svg, 'path', { d: 'M110 155 C200 155 250 105 330 105', class: 'sc-flow' });
      const eb = E(svg, 'path', { d: 'M380 30 V62', class: 'sc-flow' });
      const eo = E(svg, 'path', { d: 'M420 105 H590', class: 'sc-flow' });
      const n1 = E(svg, 'circle', { cx: 85, cy: 55, r: 28, class: 'sc-node' });
      const n2 = E(svg, 'circle', { cx: 85, cy: 155, r: 28, class: 'sc-node' });
      const nn = E(svg, 'circle', { cx: 375, cy: 105, r: 44, class: 'sc-node strong' });
      const no = E(svg, 'circle', { cx: 625, cy: 105, r: 34, class: 'sc-node' });
      const t1 = T(svg, 85, 60, '', 'sc-mono'), t2 = T(svg, 85, 160, '', 'sc-mono');
      const tw1 = T(svg, 210, 50, '', 'sc-small'), tw2 = T(svg, 210, 172, '', 'sc-small');
      const tb = T(svg, 380, 22, '', 'sc-small');
      const tz = T(svg, 375, 102, '', 'sc-mono'), ta = T(svg, 375, 120, '', 'sc-small');
      const to = T(svg, 625, 110, '', 'sc-mono sc-big');
      T(svg, 85, 200, 'inputs', 'sc-small'); T(svg, 625, 160, 'output', 'sc-small');
      let v = {}, off = [0, 0, 0, 0], speeds = [0, 0, 0, 0];
      function style(path, val, w) {
        path.style.stroke = vcol(val > 0 ? 1 : val < 0 ? -1 : 0);
        path.style.strokeWidth = w;
        path.style.opacity = Math.abs(val) < 0.01 ? 0.25 : 1;
      }
      function render() {
        ['x1', 'w1', 'x2', 'w2', 'b'].forEach((k) => {
          v[k] = parseFloat(S.q(`[data-k="${k}"]`).value);
          S.q(`[data-v="${k}"]`).textContent = v[k].toFixed(1);
        });
        const act = S.q('[data-k="act"]').value;
        const c1 = v.w1 * v.x1, c2 = v.w2 * v.x2;
        const z = c1 + c2 + v.b, y = acts[act](z);
        style(e1, c1, 2 + Math.abs(v.w1) * 3);
        style(e2, c2, 2 + Math.abs(v.w2) * 3);
        style(eb, v.b, 2 + Math.abs(v.b) * 2);
        style(eo, y, 3);
        speeds = [c1, c2, v.b, y];
        n1.style.fill = vcol(v.x1 / 2); n2.style.fill = vcol(v.x2 / 2);
        nn.style.fill = vcol(z / 3); no.style.fill = vcol(y / 2);
        t1.textContent = fmt(v.x1, 1); t2.textContent = fmt(v.x2, 1);
        tw1.textContent = `× w1 ${fmt(v.w1, 1)} = ${fmt(c1)}`; tw2.textContent = `× w2 ${fmt(v.w2, 1)} = ${fmt(c2)}`;
        tb.textContent = `+ bias ${fmt(v.b, 1)}`;
        tz.textContent = `z = ${fmt(z)}`; ta.textContent = act;
        to.textContent = fmt(y);
        let say = `The neuron adds ${fmt(c1)} + ${fmt(c2)} + ${fmt(v.b, 1)} = <strong>${fmt(z)}</strong>. `;
        if (act === 'relu') say += z < 0 ? 'The sum is negative, so ReLU gives <strong>0</strong>. The neuron is "off".' : `The sum is positive, so ReLU passes it: <strong>${fmt(y)}</strong>.`;
        else if (act === 'sigmoid') say += `Sigmoid squeezes it into the range 0 to 1: <strong>${fmt(y)}</strong>.`;
        else say += 'With no activation, the output is the sum. Many such layers are the same as one layer.';
        S.say(say);
      }
      S.root.addEventListener('input', render);
      S.root.addEventListener('change', render);
      render();
      return {
        tick(dt) {
          [e1, e2, eb, eo].forEach((p, i) => {
            off[i] = (off[i] - Math.sign(speeds[i]) * Math.min(3, Math.abs(speeds[i])) * dt * 0.03) % 24;
            p.style.strokeDashoffset = off[i];
          });
        },
      };
    },
  });

  // ---------- 2b. A small network: forward pass ----------
  Scenes.def('network', {
    title: 'Animation: a forward pass through a small network',
    viewBox: '0 0 720 320',
    legend: '<span class="lg pos">positive</span><span class="lg neg">negative</span><span>Line width = size of the weight. Node color = its value.</span>',
    build(S) {
      const svg = S.svg;
      const W1 = [[0.9, -0.6, 0.4], [-0.7, 0.8, 0.5], [0.5, 0.6, -0.9], [-0.4, -0.5, 0.7]];
      const b1 = [0.1, 0.0, -0.1, 0.2];
      const W2 = [[0.8, -0.6, 0.7, 0.3], [-0.5, 0.9, -0.4, 0.6]];
      const inputs = [[1.0, 0.5, -0.5], [-0.8, 0.9, 0.3], [0.4, -0.7, 0.9]];
      const X = [110, 360, 610];
      const Y = [[90, 170, 250], [60, 130, 200, 270], [130, 210]];
      T(svg, X[0], 30, 'Input', 'sc-cap'); T(svg, X[1], 30, 'Hidden layer (ReLU)', 'sc-cap'); T(svg, X[2], 30, 'Output', 'sc-cap');
      const edges1 = [], edges2 = [];
      const eG = G(svg), pG = G(svg), nG = G(svg);
      function edge(arr, x1, y1, x2, y2, w) {
        const p = E(eG, 'path', { d: `M${x1 + 26} ${y1} L${x2 - 26} ${y2}`, class: 'sc-wedge' });
        p.style.stroke = vcol(w > 0 ? 0.8 : -0.8);
        p.style.strokeWidth = 0.8 + Math.abs(w) * 3.2;
        const d = dot(pG, 'sc-pulse', 5);
        arr.push({ p, d, w });
      }
      W1.forEach((row, j) => row.forEach((w, i) => edge(edges1, X[0], Y[0][i], X[1], Y[1][j], w)));
      W2.forEach((row, k) => row.forEach((w, j) => edge(edges2, X[1], Y[1][j], X[2], Y[2][k], w)));
      const nodes = Y.map((col, l) => col.map((y) => {
        const c = E(nG, 'circle', { cx: X[l], cy: y, r: 24, class: 'sc-node' });
        const t = T(nG, X[l], y + 5, '', 'sc-mono');
        return { c, t };
      }));
      let run = 0, x, z, h, o;
      function compute() {
        x = inputs[run % inputs.length];
        z = W1.map((r, j) => r.reduce((s, w, i) => s + w * x[i], b1[j]));
        h = z.map((v) => Math.max(0, v));
        o = W2.map((r) => r.reduce((s, w, j) => s + w * h[j], 0));
      }
      function setNode(n, v) { n.c.style.fill = v == null ? '' : vcol(v); n.t.textContent = v == null ? '' : fmt(v, 2); }
      function clear() { nodes.flat().forEach((n) => setNode(n, null)); }
      function pulses(arr, vals, srcIdx, e) {
        arr.forEach((a, k) => {
          const sv = vals[srcIdx(k)];
          a.d.style.fill = vcol(a.w * sv >= 0 ? 1 : -1);
          a.d.setAttribute('r', 2.5 + Math.min(5, Math.abs(a.w * sv) * 5));
          if (Math.abs(sv) < 1e-6) { a.d.setAttribute('opacity', 0); return; }
          along(a.d, a.p, e);
        });
      }
      compute();
      return {
        steps() {
          compute();
          const off = z.map((v, j) => (v < 0 ? j : -1)).filter((j) => j >= 0);
          const steps = [
            { label: `input set ${run % inputs.length + 1} · inputs`, say: `Three input values enter the network: ${x.map((v) => fmt(v, 1)).join(', ')}.`, dur: 700,
              enter: clear, frame(e) { nodes[0].forEach((n, i) => setNode(n, x[i] * e)); } },
            { label: 'layer 1', say: 'Each value travels along every edge to the next layer. The edge multiplies the value by its <strong>weight</strong>. A dot shows the result: orange is positive, blue is negative.', dur: 1600,
              frame(e) { pulses(edges1, x, (k) => k % 3, e); } },
            { label: 'hidden layer', dur: 800,
              say: off.length
                ? `Each hidden neuron adds its inputs and its bias, then applies ReLU. Neuron ${off.map((j) => j + 1).join(' and ')} got a negative sum (${off.map((j) => fmt(z[j])).join(', ')}), so ReLU gives 0 and the neuron is "off".`
                : 'Each hidden neuron adds its inputs and its bias, then applies ReLU. All sums are positive here, so ReLU passes them.',
              frame(e) { nodes[1].forEach((n, j) => setNode(n, h[j] * e)); } },
            { label: 'layer 2', say: 'The hidden values travel to the output layer, with their own weights. A neuron with value 0 sends nothing.', dur: 1600,
              frame(e) { pulses(edges2, h, (k) => k % 4, e); } },
            { label: 'output', say: `The output layer gives ${o.map((v) => fmt(v)).join(' and ')}. This was one <strong>forward pass</strong>. Training changes the weights until these outputs are correct.`, dur: 700, hold: 2600,
              frame(e) { nodes[2].forEach((n, k) => setNode(n, o[k] * e)); } },
          ];
          run++;
          return steps;
        },
        reset() { run = 0; clear(); },
      };
    },
  });

  // ---------- 3. Gradient descent ----------
  Scenes.def('descent', {
    title: 'Animation: gradient descent on one weight',
    viewBox: '0 0 720 290',
    controls: `
      <div class="ctl-row">
        <label>learning rate <input type="range" min="0.01" max="1.05" step="0.01" value="0.1" data-k="lr"><span class="val" data-v="lr"></span></label>
        <span class="preset-label">Try:</span>
        <button class="sbtn ghost" data-lr="0.03">0.03 slow</button>
        <button class="sbtn ghost" data-lr="0.3">0.3 good</button>
        <button class="sbtn ghost" data-lr="0.9">0.9 zigzag</button>
        <button class="sbtn ghost" data-lr="1.05">1.05 diverges</button>
      </div>`,
    note: 'The loss here is <code>(w − 3)² + 1</code>, so the gradient (the slope) is <code>2(w − 3)</code>. The best weight is w = 3.',
    build(S) {
      const svg = S.svg;
      const f = (w) => (w - 3) ** 2 + 1, g = (w) => 2 * (w - 3);
      const W0 = -1.5;
      const X = (w) => 50 + ((w + 3) / 12) * 440, Y = (l) => 250 - (Math.min(l, 38) / 38) * 225;
      E(svg, 'line', { x1: 50, y1: 250, x2: 495, y2: 250, class: 'sc-axis' });
      E(svg, 'line', { x1: 50, y1: 20, x2: 50, y2: 250, class: 'sc-axis' });
      T(svg, 495, 270, 'weight w', 'sc-small', 'end'); T(svg, 56, 22, 'loss', 'sc-small', 'start');
      T(svg, X(3), 268, '3', 'sc-small');
      let d = '';
      for (let i = 0; i <= 120; i++) { const w = -3 + i / 10; d += (i ? 'L' : 'M') + X(w).toFixed(1) + ',' + Y(f(w)).toFixed(1); }
      E(svg, 'path', { d, class: 'sc-curve' });
      const clip = E(E(svg, 'defs'), 'clipPath', { id: 'descClip' });
      E(clip, 'rect', { x: 50, y: 10, width: 445, height: 240 });
      const plot = G(svg, { 'clip-path': 'url(#descClip)' });
      const trail = G(plot);
      const tangent = E(plot, 'line', { class: 'sc-tangent' });
      const stepArrow = E(plot, 'line', { class: 'sc-steparrow', 'marker-end': 'url(#scArrow)' });
      const ball = E(plot, 'circle', { r: 9, class: 'sc-ball' });
      // mini loss chart
      E(svg, 'rect', { x: 530, y: 20, width: 170, height: 120, rx: 8, class: 'sc-box' });
      T(svg, 615, 40, 'loss per step', 'sc-small');
      const hist = E(svg, 'polyline', { class: 'sc-hist', points: '' });
      const readout = T(svg, 615, 170, '', 'sc-mono');
      const readout2 = T(svg, 615, 192, '', 'sc-small');
      let w = W0, n = 0, losses = [f(W0)], done = false;
      const lrIn = S.q('[data-k="lr"]');
      const lr = () => parseFloat(lrIn.value);
      function place(wv, hop) {
        const vis = wv > -3 && wv < 9;
        ball.setAttribute('opacity', vis ? 1 : 0);
        ball.setAttribute('cx', X(wv)); ball.setAttribute('cy', Y(f(wv)) - (hop || 0));
      }
      function drawHist() {
        const fin = losses.filter(isFinite);
        const m = Math.max(...fin.slice(0, 40), 2);
        const dx = 140 / Math.max(10, fin.length - 1);
        hist.setAttribute('points', fin.map((l, i) => `${545 + i * dx},${130 - (Math.min(l, m) / m) * 75}`).join(' '));
        readout.textContent = `step ${n}  w = ${isFinite(w) ? w.toFixed(3) : '∞'}`;
        readout2.textContent = `loss = ${isFinite(f(w)) ? f(w).toFixed(3) : '∞'}`;
      }
      function addTrail(a) { E(trail, 'circle', { cx: X(a), cy: Y(f(a)), r: 3, class: 'sc-trail' }); }
      function reset() {
        w = W0; n = 0; losses = [f(W0)]; done = false; trail.textContent = '';
        tangent.setAttribute('opacity', 0); stepArrow.setAttribute('opacity', 0);
        S.q('[data-v="lr"]').textContent = lr().toFixed(2);
        place(w); drawHist();
      }
      lrIn.addEventListener('input', () => S.restart());
      S.root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-lr]');
        if (b) { lrIn.value = b.dataset.lr; S.restart(); }
      });
      reset();
      return {
        reset,
        steps() {
          if (done) return [];
          const a = w, grad = g(a), b = a - lr() * grad;
          const dir = grad < 0 ? 'right' : 'left';
          let extra = '';
          if (Math.abs(b - 3) > Math.abs(a - 3) + 1e-9) extra = ' The step goes past the minimum and lands <em>higher</em>. The learning rate is too large.';
          else if (Math.sign(b - 3) !== Math.sign(a - 3) && Math.abs(a - 3) > 0.01) extra = ' The step jumps over the minimum to the other side.';
          return [{
            label: `step ${n + 1}`,
            say: `At w = ${fmt(a)} the slope is ${fmt(grad)}. The loss goes down to the ${dir}, so w moves ${dir}: w − ${lr().toFixed(2)} × (${fmt(grad)}) = <strong>${fmt(b)}</strong>.${extra}`,
            dur: n < 4 ? 1300 : 500, hold: n < 4 ? 1500 : 120,
            enter() { addTrail(a); },
            frame(e, t) {
              const show = sub(t, 0, 0.35);
              const span = 1.4;
              tangent.setAttribute('opacity', show > 0 && t < 1 ? 1 : 0);
              tangent.setAttribute('x1', X(a - span)); tangent.setAttribute('y1', Y(f(a) - grad * span));
              tangent.setAttribute('x2', X(a + span)); tangent.setAttribute('y2', Y(f(a) + grad * span));
              const ar = sub(t, 0.15, 0.45);
              stepArrow.setAttribute('opacity', ar > 0 && t < 1 ? 1 : 0);
              stepArrow.setAttribute('x1', X(a)); stepArrow.setAttribute('y1', 240);
              stepArrow.setAttribute('x2', X(a + (b - a) * ar)); stepArrow.setAttribute('y2', 240);
              const j = sub(t, 0.45, 1);
              const wv = lerp(a, b, j);
              const ly = lerp(f(a), f(b), j);
              ball.setAttribute('cx', X(wv)); ball.setAttribute('cy', Y(ly) - Math.sin(j * Math.PI) * 30);
              ball.setAttribute('opacity', wv > -3 && wv < 9 ? 1 : 0);
              if (t >= 1) {
                w = b; n++; losses.push(f(b)); drawHist();
                if (!isFinite(w) || Math.abs(w) > 1e4) { done = true; S.say(`After ${n} steps the weight is out of control. The training <strong>diverged</strong>. Use a smaller learning rate.`); }
                else if (n >= 200) { done = true; S.say(`After ${n} steps the weight is ${fmt(w)}, near the minimum but not at it. The learning rate is very small, so the training is <strong>slow</strong>.`); }
                else if (Math.abs(w - 3) < 0.005) { done = true; S.say(`After ${n} steps the weight is at the minimum. The training <strong>converged</strong>. Try another learning rate.`); }
                else if (Math.abs(w - 3) > 30) { done = true; S.say(`After ${n} steps the weight is far outside the plot. The training <strong>diverged</strong>. Each step made the loss larger.`); }
              }
            },
          }];
        },
      };
    },
  });

  // ---------- 4. Backpropagation on a tiny graph ----------
  Scenes.def('backprop', {
    title: 'Animation: forward pass, backward pass, update',
    viewBox: '0 0 720 300',
    legend: '<span class="lg acc">forward: values</span><span class="lg grad">backward: gradients</span><span>The model is y = w · x, the loss is (y − 3)², and the learning rate is 0.05.</span>',
    build(S) {
      const svg = S.svg;
      const x = 2, target = 3, lr = 0.05;
      function node(cx, cy, label, wide) {
        const g = G(svg);
        const r = E(g, 'rect', { x: cx - (wide || 50), y: cy - 26, width: (wide || 50) * 2, height: 52, rx: 10, class: 'sc-box' });
        T(g, cx, cy - 6, label, 'sc-lbl');
        const v = T(g, cx, cy + 15, '', 'sc-mono');
        const gr = T(g, cx, cy + 50, '', 'sc-mono sc-gradtxt');
        return { g, r, v, gr };
      }
      const P = {
        x: 'M120 80 C170 80 185 130 228 140', w: 'M120 210 C170 210 185 160 228 150',
        y: 'M282 145 H352', loss: 'M448 145 H518', L: 'M622 145 H640',
      };
      const paths = {};
      for (const k in P) paths[k] = E(svg, 'path', { d: P[k], class: 'sc-edge', 'marker-end': 'url(#scArrow)' });
      const nX = node(70, 80, 'input x'), nW = node(70, 210, 'weight w'), nY = node(400, 145, 'y = w · x'), nLo = node(570, 145, 'loss (y − 3)²', 52), nL = node(680, 145, 'L', 28);
      nW.r.classList.add('strong');
      const mul = E(svg, 'circle', { cx: 255, cy: 145, r: 26, class: 'sc-node' }); T(svg, 255, 151, '×', 'sc-big');
      const fdots = [dot(svg, 'sc-dot'), dot(svg, 'sc-dot')], bdot = dot(svg, 'sc-gdot', 7);
      const histBox = E(svg, 'rect', { x: 540, y: 222, width: 165, height: 64, rx: 8, class: 'sc-box' });
      T(svg, 622, 238, 'loss per update', 'sc-small');
      const hist = E(svg, 'polyline', { class: 'sc-hist', points: '' });
      nX.v.textContent = '2';
      let w = 0.5, losses = [], iter = 0;
      function drawHist() { hist.setAttribute('points', losses.slice(-14).map((l, i) => `${552 + i * 11},${280 - (l / 4) * 34}`).join(' ')); }
      function clearVals() { nY.v.textContent = ''; nL.v.textContent = ''; nLo.v.textContent = ''; [nY, nW, nL, nX].forEach((n) => (n.gr.textContent = '')); }
      function flash(n, on) { n.r.classList.toggle('active', on); }
      return {
        reset() { w = 0.5; losses = []; iter = 0; clearVals(); nW.v.textContent = '0.50'; drawHist(); },
        steps() {
          if (Math.abs(w - 1.5) < 0.01) { w = 0.5; losses = []; iter = 0; }
          const y = w * x, L = (y - target) ** 2, dLdy = 2 * (y - target), dLdw = dLdy * x, w2 = w - lr * dLdw;
          iter++;
          return [
            { label: `update ${iter} · forward`, dur: 1200,
              say: `<strong>Forward pass.</strong> The values x = 2 and w = ${w.toFixed(2)} go into the multiplication. The result is y = <strong>${y.toFixed(2)}</strong>.`,
              enter() { clearVals(); nW.v.textContent = w.toFixed(2); flash(nW, false); },
              frame(e, t) { along(fdots[0], paths.x, sub(t, 0, 0.6)); along(fdots[1], paths.w, sub(t, 0, 0.6)); if (t > 0.6) { along(fdots[0], paths.y, sub(t, 0.6, 1)); } if (t >= 1) nY.v.textContent = y.toFixed(2); } },
            { label: 'forward', dur: 1000,
              say: `The loss compares y with the target 3: L = (${y.toFixed(2)} − 3)² = <strong>${L.toFixed(2)}</strong>.`,
              frame(e, t) { along(fdots[0], paths.loss, sub(t, 0, 0.6)); along(fdots[1], paths.L, sub(t, 0.6, 1)); if (t >= 1) { nL.v.textContent = L.toFixed(2); nLo.v.textContent = L.toFixed(2); } } },
            { label: 'backward', dur: 1100,
              say: `<strong>Backward pass.</strong> Start at the loss. How does L change when y changes? ∂L/∂y = 2(y − 3) = <strong>${fmt(dLdy)}</strong>.`,
              frame(e, t) { along(bdot, paths.loss, 1 - sub(t, 0, 1)); if (t >= 1) nY.gr.textContent = `∂L/∂y = ${fmt(dLdy)}`; } },
            { label: 'backward · chain rule', dur: 1100,
              say: `<strong>Chain rule.</strong> y = w · x, so ∂y/∂w = x = 2. Multiply: ∂L/∂w = ${fmt(dLdy)} × 2 = <strong>${fmt(dLdw)}</strong>.`,
              frame(e, t) { if (t < 0.4) along(bdot, paths.y, 1 - sub(t, 0, 0.4)); else along(bdot, paths.w, 1 - sub(t, 0.4, 1)); if (t >= 1) nW.gr.textContent = `∂L/∂w = ${fmt(dLdw)}`; } },
            { label: 'update', dur: 900, hold: 2000,
              say: `<strong>Update.</strong> w = ${w.toFixed(2)} − 0.05 × (${fmt(dLdw)}) = <strong>${w2.toFixed(2)}</strong>. The gradient was negative, so w increases. ${Math.abs(w2 - 1.5) < 0.01 ? 'Now y = 3 and the loss is almost 0.' : 'The next forward pass gives a smaller loss.'}`,
              enter() { flash(nW, true); losses.push(L); drawHist(); },
              frame(e, t) { nW.v.textContent = lerp(w, w2, e).toFixed(2); if (t >= 1) { w = w2; } } },
          ];
        },
      };
    },
  });
})();
