/* scenes/system.js: pretraining (10), context window and where the context lives (12), tool use and agent loop (15, 16). */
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

  // ---------- 12. Where the context lives ----------
  // The harness keeps the only lasting copy. Each request carries the full
  // context to the server. The server holds tokens and the KV cache in GPU
  // memory only while it works (plus a short-lived prompt cache).
  Scenes.def('ctxlive', {
    title: 'Animation: where the context lives',
    viewBox: '0 0 720 330',
    legend: '<span class="lg k-sys">system prompt</span><span class="lg k-tools">tool definitions</span><span class="lg k-mem">project instructions</span><span class="lg k-user">user</span><span class="lg k-asst">model answer</span>',
    note: 'Token counts and memory sizes are illustrative. The KV cache size assumes a 70B model with grouped-query attention: about 0.33 MB for each token. The 5-minute cache time is the default of the Claude API.',
    build(S) {
      const svg = S.svg;
      const LIMIT = 256, MB_PER_TOKEN = 0.33;
      // ----- static frame -----
      box(svg, 20, 30, 222, 285, 'Harness (e.g. Claude Code)');
      T(svg, 131, 66, 'conversation: the only lasting copy', 'sc-small');
      box(svg, 478, 30, 222, 285, 'Inference server');
      E(svg, 'rect', { x: 490, y: 56, width: 198, height: 160, rx: 7, class: 'sc-chip', 'stroke-dasharray': '4 4' });
      T(svg, 498, 72, 'GPU memory, during the request', 'sc-small', 'start');
      T(svg, 498, 95, 'tokens', 'sc-small', 'start');
      T(svg, 498, 129, 'KV cache', 'sc-small', 'start');
      box(svg, 490, 226, 198, 40);
      T(svg, 589, 251, 'weights: fixed during use', 'sc-lbl');
      E(svg, 'rect', { x: 490, y: 282, width: 198, height: 8, rx: 4, class: 'sc-track' });
      const useBar = E(svg, 'rect', { x: 490, y: 282, width: 0, height: 8, rx: 4, class: 'sc-barpick' });
      const useT = T(svg, 589, 305, '', 'sc-small');
      // The network boundary: the harness runs on your machine, the model in a data center.
      T(svg, 131, 20, 'Your machine', 'sc-cap');
      T(svg, 589, 20, 'Data center', 'sc-cap');
      E(svg, 'line', { x1: 359, y1: 26, x2: 359, y2: 318, class: 'sc-limit' });
      T(svg, 359, 20, 'network', 'sc-gradtxt');
      const labelBg = (y, w) => E(svg, 'rect', { x: 359 - w / 2, y: y - 12, width: w, height: 17, rx: 4, style: 'fill: var(--bg)' });
      const reqP = arrow(svg, 'M246 120 H472');
      const resP = arrow(svg, 'M472 205 H248');
      labelBg(108, 136); T(svg, 359, 108, 'request: the full context', 'sc-small');
      labelBg(193, 160); T(svg, 359, 193, 'response: only the new tokens', 'sc-small');
      const apiBg = labelBg(252, 0);
      const apiT = T(svg, 359, 252, '', 'sc-small');
      const setApi = (t) => { apiT.textContent = t; apiBg.setAttribute('width', t ? t.length * 5.6 + 14 : 0); apiBg.setAttribute('x', 359 - (t ? t.length * 5.6 + 14 : 0) / 2); };
      const dyn = G(svg);
      const pkt = G(svg, { opacity: 0 });

      // ----- state -----
      let conv, srv, kvAlpha, cacheLbl, strip;
      // conv: blocks in the harness. srv: blocks on the server, each with
      // fill (0..1 calculated) and reused (from the prompt cache).
      const K = { sys: 4, tools: 10, mem: 3, user: 1, asst: 2 };
      const NAME = { sys: 'system prompt', tools: 'tool definitions', mem: 'CLAUDE.md' };
      const total = (a) => a.reduce((s, b) => s + b.k * (b.part == null ? 1 : b.part), 0);
      const SX = 186 / 30; // px per 1k tokens on the server strip
      function reset() {
        conv = ['sys', 'tools', 'mem'].map((kind) => ({ kind, k: K[kind], lbl: NAME[kind] }));
        srv = []; kvAlpha = 1; cacheLbl = ''; strip = false;
        pkt.setAttribute('opacity', 0); setApi('');
        draw();
      }
      function draw() {
        dyn.textContent = '';
        conv.forEach((b, i) => {
          const y = 76 + i * 23, a = b.part == null ? 1 : b.part;
          E(dyn, 'rect', { x: 34, y, width: 194 * a, height: 19, rx: 4, class: 'ctx k-' + b.kind });
          if (a > 0.6) T(dyn, 42, y + 13.5, b.lbl, 'sc-small sc-ink', 'start');
          T(dyn, 222, y + 13.5, b.k + 'k', 'sc-small sc-ink', 'end');
        });
        let x = 497;
        srv.forEach((b) => {
          const w = b.k * SX * (b.part == null ? 1 : b.part);
          if (strip) E(dyn, 'rect', { x, y: 101, width: w, height: 14, class: 'ctx k-' + b.kind });
          const h = 50 * b.fill;
          if (h > 0.5) {
            E(dyn, 'rect', { x, y: 135 + 50 - h, width: w, height: h, class: 'ctx k-' + b.kind, opacity: kvAlpha * (b.reused ? 0.55 : 0.9) });
          }
          x += w;
        });
        // the layer lines across the KV cache
        if (srv.some((b) => b.fill > 0)) for (let l = 1; l < 8; l++) E(dyn, 'line', { x1: 497, x2: x, y1: 135 + l * 6.25, y2: 135 + l * 6.25, stroke: 'var(--bg)', 'stroke-width': 1, opacity: kvAlpha });
        const reused = srv.filter((b) => b.reused).reduce((s, b) => s + b.k, 0);
        if (cacheLbl) {
          const x1 = 497 + (cacheLbl === 'reuse' ? reused : total(srv)) * SX;
          E(dyn, 'path', { d: `M497 189 v4 H${x1} v-4`, class: 'sc-bracket' });
          T(dyn, 497, 207, cacheLbl === 'reuse' ? 'reused from the prompt cache' : 'prompt cache: kept 5 minutes', 'sc-small', 'start');
        }
        const kvTok = srv.filter((b) => b.fill > 0).reduce((s, b) => s + b.k * (b.part == null ? 1 : b.part) * b.fill, 0);
        T(dyn, 680, 129, kvTok ? `≈ ${(kvTok * MB_PER_TOKEN).toFixed(1)} GB` : '', 'sc-small', 'end');
        const used = strip ? total(srv) : 0;
        useBar.setAttribute('width', 198 * Math.min(1, used / LIMIT));
        useT.textContent = used ? `this request: ${Math.round(used)}k of ${LIMIT}k tokens` : `context window: ${LIMIT}k tokens per request`;
      }
      function packet(blocks) {
        pkt.textContent = '';
        const n = total(blocks), w = Math.max(12, n * 2.4);
        let x = -w / 2;
        blocks.forEach((b) => {
          const bw = (b.k / n) * w;
          E(pkt, 'rect', { x, y: -8, width: bw, height: 16, class: 'ctx k-' + b.kind });
          x += bw;
        });
        T(pkt, 0, 22, `${Math.round(n)}k tokens`, 'sc-small');
      }
      const ans = ['port 8080', 'set in config.yaml', 'yes, edit it there'];
      function turn(n) {
        return [
          {
            label: `turn ${n}: the user writes`, dur: 700, hold: n === 1 ? 1800 : 1000,
            say: n === 1 ? 'The harness builds the context: system prompt, tool definitions, and CLAUDE.md. Then the user writes a message. The harness adds it.'
              : `Turn ${n}: the user writes again. The harness adds the message to the end of its copy.`,
            enter() { conv.push({ kind: 'user', k: K.user, lbl: `user: message ${n}`, part: 0 }); },
            frame(e) { conv[conv.length - 1].part = e; draw(); },
          },
          {
            label: 'request', dur: 1300, hold: n === 1 ? 1800 : 900,
            say: n === 1 ? 'The harness sends the <strong>full context</strong> to the server. The request is all the server gets.'
              : 'The harness sends the full context <strong>again</strong>, from the system prompt to the new message. The API keeps no conversation between requests.',
            enter() { packet(conv); pkt.setAttribute('opacity', 1); setApi(n > 1 ? 'the API keeps no state between requests' : ''); },
            frame(e) { along(pkt, reqP, e); if (e >= 1) pkt.setAttribute('opacity', 0); },
          },
          {
            label: 'prefill', dur: n === 1 ? 1800 : 1200, hold: n === 1 ? 2200 : 2000,
            say: n === 1 ? '<strong>Prefill</strong>: the model reads all tokens in one parallel pass. Attention stores keys and values for each token in the <strong>KV cache</strong>, in GPU memory.'
              : 'The start of the context did not change, so the server <strong>reuses</strong> its KV cache from the prompt cache. It calculates only the new message.',
            enter() {
              const old = srv.length;
              srv = conv.map((b, i) => ({ kind: b.kind, k: b.k, fill: i < old ? 1 : 0, reused: i < old }));
              strip = true; kvAlpha = 1; cacheLbl = n > 1 ? 'reuse' : ''; setApi('');
            },
            frame(e) {
              const todo = srv.filter((b) => !b.reused);
              const per = 1 / todo.length;
              todo.forEach((b, i) => { b.fill = Math.min(1, Math.max(0, (e - i * per) / per)); });
              draw();
            },
          },
          {
            label: 'decode', dur: 1600, hold: 1600,
            say: '<strong>Decode</strong>: the model writes the answer one token at a time. Each new token adds its keys and values to the KV cache.',
            enter() { cacheLbl = ''; srv.push({ kind: 'asst', k: K.asst, fill: 1, part: 0 }); },
            frame(e) { srv[srv.length - 1].part = e; draw(); },
          },
          {
            label: 'response', dur: 1100, hold: n === 1 ? 1800 : 900,
            say: 'The response carries only the new tokens. The harness adds the answer to its copy of the conversation.',
            enter() { const a = srv[srv.length - 1]; a.part = null; packet([{ kind: 'asst', k: K.asst }]); pkt.setAttribute('opacity', 1); conv.push({ kind: 'asst', k: K.asst, lbl: `model: ${ans[n - 1]}`, part: 0 }); },
            frame(e) { along(pkt, resP, e); conv[conv.length - 1].part = sub(e, 0.85, 1); if (e >= 1) pkt.setAttribute('opacity', 0); draw(); },
          },
          {
            label: 'request ends', dur: 900, hold: n === 1 ? 3000 : 1400,
            say: n === 1 ? 'The request ends. The server keeps the KV cache in memory next to the GPUs, as a <strong>prompt cache</strong>, for 5 minutes. The weights did not change: the model learned nothing.'
              : 'The request ends again. Each use of the prompt cache starts its 5 minutes again. The harness on your machine keeps the conversation.',
            enter() { strip = false; srv.forEach((b) => { b.part = null; }); },
            frame(e) { kvAlpha = 1 - 0.55 * e; cacheLbl = e > 0.5 ? 'keep' : ''; draw(); },
          },
        ];
      }
      return {
        reset,
        steps() {
          return [
            { label: 'start', dur: 300, hold: 1600, say: 'The context lives in two places. The harness on your machine keeps the conversation. The server in the data center holds it only for a short time.', enter: reset },
            ...turn(1), ...turn(2), ...turn(3),
            {
              label: 'cache expires', dur: 1200, hold: 2600,
              say: 'No new request comes for 5 minutes. The prompt cache expires, and the server memory is empty. The next request must calculate the full context again.',
              frame(e) { kvAlpha = 0.45 * (1 - e); cacheLbl = e < 0.5 ? 'keep' : ''; if (e >= 1) srv = []; draw(); },
            },
            {
              label: 'the limit', dur: 300, hold: 3200,
              say: () => `The context window limit (here ${LIMIT}k tokens) applies to one request: input plus output. This conversation uses ${total(conv)}k. When it comes near the limit, the harness must compact it.`,
            },
          ];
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
      ['h>m', 'tool_result', 'harness', 'The harness adds the result to the context and calls the model again.'],
      ['m>h', 'tool_use: read_file("src/sum.js")', 'model', 'The model reads the code under test.'],
      ['h>t', 'read src/sum.js', 'harness', 'The harness reads the file.'],
      ['t>h', 'return a + b - 1', 'tool', 'The bug is visible: "- 1".'],
      ['h>m', 'tool_result', 'harness', 'Back to the model.'],
      ['m>h', 'tool_use: edit("src/sum.js")', 'model', 'The model asks to edit the file.'],
      ['h>u', 'Allow edit of src/sum.js?', 'harness', 'Edits need approval in this <strong>permission mode</strong>. The harness asks the user.'],
      ['u>h', 'Yes', 'user', 'The user approves the edit.'],
      ['h>t', 'edit src/sum.js', 'harness', 'The harness changes the file.'],
      ['t>h', 'ok', 'tool', 'The tool changes the file.'],
      ['h>m', 'tool_result', 'harness', 'The harness calls the model again.'],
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
