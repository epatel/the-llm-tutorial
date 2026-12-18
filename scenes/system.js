/* scenes/system.js: pretraining (10), context window (12), tool use and agent loop (15, 16). */
(function () {
  const { E, G, T, box, arrow, dot, along, lerp, sub, fmt, pcol, seeded } = Scenes.h;

  // ---------- 10. A pretraining run ----------
  Scenes.def('pretrain', {
    title: 'Animation: a pretraining run',
    viewBox: '0 0 720 300',
    note: 'The curve and the sample outputs show the typical pattern. They are not from one real run.',
    build(S) {
      const svg = S.svg;
      const X0 = 60, X1 = 420, Y0 = 250, Y1 = 30;
      const LMAX = 12;
      E(svg, 'line', { x1: X0, y1: Y0, x2: X1, y2: Y0, class: 'sc-axis' });
      E(svg, 'line', { x1: X0, y1: Y1, x2: X0, y2: Y0, class: 'sc-axis' });
      T(svg, X1, 272, 'training steps →', 'sc-small', 'end');
      T(svg, X0 - 8, Y1 + 4, 'loss', 'sc-small', 'end');
      [0, 4, 8, 12].forEach((l) => T(svg, X0 - 8, Y0 - (l / LMAX) * (Y0 - Y1) + 4, l, 'sc-small', 'end'));
      const rnd = seeded(3);
      const N = 300;
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        const l = 1.9 + 9.6 * Math.exp(-s / 0.07) + 1.2 * Math.exp(-s / 0.4) + (rnd() - 0.5) * 0.5 * (1 - s * 0.6);
        pts.push([X0 + s * (X1 - X0), Y0 - (Math.min(LMAX, Math.max(0, l)) / LMAX) * (Y0 - Y1), l]);
      }
      pts[0][2] = 11.5; pts[0][1] = Y0 - (11.5 / LMAX) * (Y0 - Y1);
      const curve = E(svg, 'polyline', { class: 'sc-losscurve', points: '' });
      const head = E(svg, 'circle', { r: 5, class: 'sc-ball' });
      const cps = [0, 0.03, 0.1, 0.25, 0.55, 1];
      const samples = ['q7x%lr ef zz', 'the the the the', 'cat the on sat', 'floor of the house', 'mat.', 'mat and fell asleep.'];
      const says = [
        'Step 0: the weights are random. Each of 100,000 tokens is equally probable, so the loss is about 11.5 (−log of 1/100,000). The output is noise.',
        'The model learns the most frequent tokens first. "the" is a safe guess almost everywhere.',
        'It learns which words go together, and some word order.',
        'It learns grammar and which words fit the meaning of the sentence.',
        'It learns facts and longer patterns. The output is now a correct, probable continuation.',
        'The loss curve is almost flat, but small gains continue. This run used trillions of tokens and weeks of GPU time.',
      ];
      const tokTxt = ['0', '0.2T', '0.8T', '2T', '4T', '8T'];
      E(svg, 'rect', { x: 450, y: 30, width: 250, height: 220, rx: 10, class: 'sc-box' });
      T(svg, 465, 56, 'Checkpoint sample', 'sc-cap', 'start');
      T(svg, 465, 90, 'Prompt:', 'sc-small', 'start');
      T(svg, 465, 112, 'The cat sat on the', 'sc-mono', 'start');
      T(svg, 465, 146, 'Model output:', 'sc-small', 'start');
      const outT = T(svg, 465, 170, '', 'sc-mono sc-acc', 'start');
      const stepT = T(svg, 465, 214, '', 'sc-small', 'start');
      const lossT = T(svg, 465, 234, '', 'sc-small', 'start');
      const markG = G(svg);
      let k = 0;
      function drawTo(s) {
        const n = Math.round(s * N);
        curve.setAttribute('points', pts.slice(0, n + 1).map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
        head.setAttribute('cx', pts[n][0]); head.setAttribute('cy', pts[n][1]);
        return pts[n];
      }
      function reset() { k = 0; markG.textContent = ''; drawTo(0); outT.textContent = ''; stepT.textContent = ''; lossT.textContent = ''; }
      reset();
      return {
        reset,
        steps() {
          if (k >= cps.length) { return [{ label: 'restart', dur: 200, hold: 400, say: 'Start a new run.', enter: reset }]; }
          const a = k ? cps[k - 1] : 0, b = cps[k], i = k;
          return [{
            label: `checkpoint ${i + 1} of ${cps.length}`, dur: i ? 1600 : 400, hold: 2600, say: says[i],
            frame(e, t) {
              const p = drawTo(lerp(a, b, t));
              if (t >= 1) {
                E(markG, 'circle', { cx: p[0], cy: p[1], r: 4, class: 'sc-mark' });
                outT.textContent = samples[i];
                stepT.textContent = `tokens seen: ${tokTxt[i]}`;
                lossT.textContent = `loss: ${(i ? p[2] : 11.5).toFixed(1)}`;
                k++;
              }
            },
          }];
        },
      };
    },
  });

  // ---------- 12. The context window fills, then compacts ----------
  Scenes.def('context', {
    title: 'Animation: the context window during an agent session',
    viewBox: '0 0 720 165',
    legend: '<span class="lg k-sys">system prompt</span><span class="lg k-tools">tool definitions</span><span class="lg k-mem">project instructions</span><span class="lg k-user">user</span><span class="lg k-asst">model + tool calls</span><span class="lg k-res">tool results</span><span class="lg k-sum">summary</span>',
    build(S) {
      const svg = S.svg;
      const MAX = 200, X0 = 20, W = 680, Y = 70, H = 54;
      const sx = (k) => (k / MAX) * W;
      E(svg, 'rect', { x: X0, y: Y, width: W, height: H, rx: 8, class: 'sc-track' });
      const limit = E(svg, 'line', { x1: X0 + sx(170), y1: Y - 10, x2: X0 + sx(170), y2: Y + H + 10, class: 'sc-limit' });
      T(svg, X0 + sx(170), Y - 16, 'compaction point', 'sc-small');
      T(svg, X0 + W, Y + H + 18, '200k tokens', 'sc-small', 'end');
      const blocksG = G(svg);
      const usedT = T(svg, X0, 36, '', 'sc-mono', 'start');
      const turnT = T(svg, X0 + W, 36, '', 'sc-small', 'end');
      const cacheB = E(svg, 'path', { class: 'sc-bracket', d: '' });
      const cacheT = T(svg, 0, Y + H + 30, '', 'sc-small', 'start');
      let blocks = [];
      const used = () => blocks.reduce((s, b) => s + b.k, 0);
      function draw(growIdx, g) {
        blocksG.textContent = '';
        let x = X0;
        blocks.forEach((b, i) => {
          const w = sx(b.k) * (i === growIdx ? g : 1) * (b.shrink == null ? 1 : b.shrink);
          if (w < 0.3) return;
          const r = E(blocksG, 'rect', { x, y: Y, width: w, height: H, class: 'ctx k-' + b.kind });
          if (w > 26) T(blocksG, x + w / 2, Y + H / 2 + 4, b.lbl, 'sc-small sc-ink');
          x += w;
        });
        usedT.textContent = `used: ${Math.round(used())}k of ${MAX}k tokens`;
        const pre = blocks.filter((b) => b.fixed).reduce((s, b) => s + b.k, 0);
        if (pre) { cacheB.setAttribute('d', `M${X0} ${Y + H + 6} v6 H${X0 + sx(pre)} v-6`); cacheT.setAttribute('x', X0); cacheT.textContent = '↑ the same prefix in every turn: prompt caching reuses it'; }
        else { cacheB.setAttribute('d', ''); cacheT.textContent = ''; }
      }
      const fixed = [
        { kind: 'sys', k: 6, lbl: 'sys', fixed: true, say: 'The harness puts the <strong>system prompt</strong> first. It sets the role and the rules.' },
        { kind: 'tools', k: 12, lbl: 'tools', fixed: true, say: 'Next come the <strong>tool definitions</strong>: the name, the description, and the schema of each tool.' },
        { kind: 'mem', k: 5, lbl: 'mem', fixed: true, say: 'Then the <strong>project instructions</strong>, for example CLAUDE.md. Now the user can start.' },
      ];
      const turn = (n) => [
        { kind: 'user', k: 1, lbl: 'u', say: `Turn ${n}: the user writes a request. It is small.` },
        { kind: 'asst', k: 2, lbl: 'm', say: 'The model answers with tool calls, for example "read these three files".' },
        { kind: 'res', k: 22 + (n % 3) * 8, lbl: 'tool results', say: 'The <strong>tool results</strong> are large: file contents and command output. They use most of the space.' },
        { kind: 'asst', k: 3, lbl: 'm', say: 'The model reads the results and continues. Every later turn sends all of this again.' },
      ];
      let queue = [], tn = 0;
      function reset() { blocks = []; queue = fixed.slice(); tn = 0; draw(); turnT.textContent = ''; }
      reset();
      return {
        reset,
        steps() {
          if (!queue.length) {
            if (used() > 170) {
              return [{
                label: 'compaction', dur: 1600, hold: 3000,
                say: 'The context is almost full. The harness <strong>compacts</strong> it: it replaces the old turns with a short summary. The system prompt, tools, and instructions stay.',
                enter() { blocks.forEach((b) => { if (!b.fixed) b.shrink = 1; }); },
                frame(e, t) {
                  blocks.forEach((b) => { if (!b.fixed && b.kind !== 'sum') b.shrink = 1 - e; });
                  if (t >= 1) { blocks = blocks.filter((b) => b.fixed); blocks.push({ kind: 'sum', k: 6, lbl: 'summary' }); }
                  draw();
                },
              }, {
                label: 'after compaction', dur: 300, hold: 3000,
                say: 'Now there is room again. Details from the old turns are gone, so put important facts in files that the agent can read again.',
                frame() { draw(); },
              }, { label: 'restart', dur: 200, hold: 500, say: 'A new session starts with an empty context.', enter: reset }];
            }
            tn++; queue = turn(tn);
          }
          const b = queue.shift();
          return [{
            label: tn ? `turn ${tn}` : 'start of session', dur: 700, hold: tn > 2 ? 900 : 1500, say: b.say,
            enter() { blocks.push(b); turnT.textContent = tn ? `turn ${tn}` : ''; },
            frame(e) { draw(blocks.length - 1, e); },
          }];
        },
      };
    },
  });

  // ---------- 15 / 16. Tool use and the agent loop ----------
  const scripts = {
    port: [
      ['u>h', 'Which port does the app use?', 'user', 'The user asks a question. The harness adds it to the context.'],
      ['h>m', 'context + tools', 'harness', 'The harness sends the system prompt, the tool definitions, and the conversation to the model.'],
      ['m>h', 'tool_use: read_file("config.yaml")', 'model', 'The model cannot read files. It answers with a <code>tool_use</code> block: the tool name and its input. The <code>stop_reason</code> is <code>tool_use</code>.'],
      ['h>t', 'read config.yaml', 'harness', 'The <strong>harness</strong> runs the tool. The model never touches the file system.'],
      ['t>h', 'port: 8080', 'tool', 'The tool returns the file contents.'],
      ['h>m', 'tool_result: port: 8080', 'harness', 'The harness adds a <code>tool_result</code> block to the context and calls the model again.'],
      ['m>h', 'The app uses port 8080.', 'model', 'Now the model has the fact. It writes the final answer. The <code>stop_reason</code> is <code>end_turn</code>.'],
      ['h>u', 'The app uses port 8080.', 'harness', 'The harness shows the answer to the user. The loop stops.'],
    ],
    fix: [
      ['u>h', 'Fix the failing test.', 'user', 'The user gives a task, not a question. The agent must find the problem by itself.'],
      ['h>m', 'context + tools', 'harness', 'The harness sends the context to the model.'],
      ['m>h', 'tool_use: bash("npm test")', 'model', 'The model decides to run the tests first, to see the failure.'],
      ['h>t', 'npm test', 'harness', 'Running tests is on the allow list, so the harness runs it without a question.'],
      ['t>h', 'FAIL sum.test.js: expected 3, got 2', 'tool', 'The tool result shows a real failure. The model does not have to guess.'],
      ['h>m', 'tool_result', 'harness', 'The result goes into the context. The model is called again.'],
      ['m>h', 'tool_use: read_file("src/sum.js")', 'model', 'The model reads the code under test.'],
      ['h>t', 'read src/sum.js', 'harness', 'The harness reads the file.'],
      ['t>h', 'return a + b - 1', 'tool', 'The bug is visible: "- 1".'],
      ['h>m', 'tool_result', 'harness', 'Back to the model.'],
      ['m>h', 'tool_use: edit("src/sum.js")', 'model', 'The model asks to edit the file.'],
      ['h>u', 'Allow edit of src/sum.js?', 'harness', 'Edits need approval in this <strong>permission mode</strong>. The harness asks the user.'],
      ['u>h', 'Yes', 'user', 'The user approves the edit.'],
      ['h>t', 'edit src/sum.js', 'harness', 'The harness changes the file.'],
      ['t>h', 'ok', 'tool', 'The edit is done.'],
      ['h>m', 'tool_result', 'harness', 'The model is called again.'],
      ['m>h', 'tool_use: bash("npm test")', 'model', 'The model checks its own work: it runs the tests again.'],
      ['h>t', 'npm test', 'harness', 'The harness runs the tests.'],
      ['t>h', 'PASS 12 tests', 'tool', 'All tests pass. Now the result is a fact, not a guess.'],
      ['h>m', 'tool_result', 'harness', 'The model sees the passing tests.'],
      ['m>h', 'Fixed: removed "- 1" in sum.js. Tests pass.', 'model', 'The model writes the final answer. The stop_reason is end_turn.'],
      ['h>u', 'Fixed. Tests pass.', 'harness', 'The harness shows the answer. The harness called the model 5 times for this one task.'],
    ],
  };
  Scenes.def('agent', (el) => ({
    title: el.dataset.script === 'fix' ? 'Animation: the agent loop fixes a bug' : 'Animation: one tool call, step by step',
    viewBox: '0 0 720 300',
    controls: '<ol class="transcript" data-tr></ol>',
    build(S) {
      const svg = S.svg;
      const script = scripts[el.dataset.script || 'port'];
      const N = {
        u: { x: 90, y: 150, lbl: 'User', cls: '' },
        h: { x: 330, y: 150, lbl: 'Harness', cls: 'strong' },
        m: { x: 590, y: 60, lbl: 'Model', cls: '' },
        t: { x: 590, y: 240, lbl: 'Tools', cls: '' },
      };
      const nodes = {};
      const pathsG = G(svg);
      // two parallel lanes per pair, one for each direction
      const lane = (a, b, off) => {
        const A = N[a], B = N[b];
        const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy);
        const nx = -dy / L * off, ny = dx / L * off;
        const sA = a === 'h' ? 96 : 62, sB = b === 'h' ? 96 : 62;
        return `M${A.x + dx / L * sA + nx} ${A.y + dy / L * sA * 0.6 + ny} L${B.x - dx / L * sB + nx} ${B.y - dy / L * sB * 0.6 + ny}`;
      };
      const P = {};
      [['u', 'h'], ['h', 'm'], ['h', 't']].forEach(([a, b]) => {
        P[a + '>' + b] = E(pathsG, 'path', { d: lane(a, b, -7), class: 'sc-edge thin', 'marker-end': 'url(#scArrow)' });
        P[b + '>' + a] = E(pathsG, 'path', { d: lane(b, a, -7), class: 'sc-edge thin', 'marker-end': 'url(#scArrow)' });
      });
      for (const k in N) {
        const n = N[k];
        const w = k === 'h' ? 190 : 120, h = k === 'h' ? 84 : 56;
        const g = G(svg);
        const r = E(g, 'rect', { x: n.x - w / 2, y: n.y - h / 2, width: w, height: h, rx: 12, class: 'sc-box ' + n.cls });
        T(g, n.x, n.y + 5, n.lbl, 'sc-big');
        nodes[k] = r;
      }
      T(svg, 330, 178, 'loop · permissions · context', 'sc-small');
      T(svg, 590, 284, 'read_file · bash · edit', 'sc-small');
      T(svg, 590, 104, 'forward passes only', 'sc-small');
      const pkt = G(svg, { opacity: 0 });
      const pr = E(pkt, 'rect', { x: -60, y: -13, height: 26, width: 120, rx: 7, class: 'sc-packet' });
      const pt = T(pkt, 0, 5, '', 'sc-mono sc-ink');
      const ctxT = T(svg, 20, 290, '', 'sc-small', 'start');
      const tr = S.q('[data-tr]');
      let i = 0, calls = 0;
      function reset() { i = 0; calls = 0; tr.innerHTML = ''; ctxT.textContent = ''; Object.values(nodes).forEach((n) => n.classList.remove('active')); }
      reset();
      return {
        reset,
        steps() {
          if (i >= script.length) return [{ label: 'restart', dur: 200, hold: 2600, say: 'The task is complete. The animation starts again.', enter: reset }];
          const [route, msg, who, say] = script[i++];
          const [a, b] = route.split('>');
          return [{
            label: `step ${i} of ${script.length}`, dur: 1100, hold: 1500, say,
            enter() {
              Object.values(nodes).forEach((n) => n.classList.remove('active'));
              nodes[a].classList.add('active');
              const short = msg.length > 30 ? msg.slice(0, 29) + '…' : msg;
              pt.textContent = short;
              const w = Math.max(60, short.length * 7.2 + 18);
              pr.setAttribute('x', -w / 2); pr.setAttribute('width', w);
              pr.setAttribute('class', 'sc-packet p-' + who);
              if (route === 'h>m') calls++;
            },
            frame(e, t) {
              along(pkt, P[route], e);
              pkt.setAttribute('opacity', t >= 1 ? 0 : 1);
              if (t >= 1) {
                nodes[a].classList.remove('active'); nodes[b].classList.add('active');
                const li = document.createElement('li');
                li.className = 'tr-' + who;
                li.innerHTML = `<span class="tr-who">${{ user: 'User', harness: 'Harness', model: 'Model', tool: 'Tool' }[who]}</span><code></code>`;
                li.querySelector('code').textContent = msg;
                tr.appendChild(li);
                tr.scrollTop = tr.scrollHeight;
                ctxT.textContent = `model calls so far: ${calls}`;
              }
            },
          }];
        },
      };
    },
  }));
})();
