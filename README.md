# How an LLM Works: From Neurons to Agents

An interactive, single-page HTML tutorial that explains what a large language model is, how it is built and trained, and how a harness turns it into an agent. The goal: give enough understanding of the model to work well with agentic setups such as Claude Code.

The format follows the tutorials at https://rpi5.memention.net/tutorials/ (sidebar navigation, keyboard paging, dark / light theme, quiz). Seventeen animated scenes show the ideas step by step: a token loop, a forward pass, gradient descent, backpropagation, BPE merges, embeddings during training, attention, the residual stream, sampling, a reasoning model, a pretraining run, the context window, where the context lives, and the agent loop. Each scene has Play, Step, Reset, and a sentence that says what happens and why.

## Animated overview

`overview.html` is a page that is almost only animation. It starts with one neuron and adds one part at a time around the earlier parts: feed-forward network, Transformer block, model, tokenizer and sampler, generation loop, inference server, harness, and agent. The camera zooms out at each step. Use ← → or the buttons, or press Auto.

## Contents

| # | Section | Topics |
|---|---------|--------|
| 0 | Introduction | Overview and reading path |
| 1 | The Big Picture | Model, weights, parameters, inference server, harness |
| 2 | Neural Networks | Neuron, weights, bias, activation function, layers |
| 3 | Loss & Gradient Descent | Loss, cross-entropy, gradient, learning rate, batch, epoch, optimizer |
| 4 | Backpropagation | Chain rule, forward / backward pass, autograd |
| 5 | Tokens | Tokenizer, BPE, token IDs, special tokens |
| 6 | Embeddings | Embedding table, vector space, position, RAG |
| 7 | Attention | Query / key / value, softmax, causal mask, multi-head |
| 8 | The Transformer | Blocks, MLP, residual stream, normalization, logits, MoE |
| 9 | Generating Text | Autoregressive loop, temperature, top-k / top-p, reasoning models and thinking, prefill, KV cache |
| 10 | Pretraining | Next-token prediction, data, scaling laws, base model |
| 11 | Post-Training | SFT, RLHF, Constitutional AI, verifiable rewards, reasoning models |
| 12 | Context Window | Chat format, system prompt, statelessness, where the context lives, in-context learning |
| 13 | Inference | Hosted vs local, quantization, TTFT, tokens per second |
| 14 | Limits | Hallucination, knowledge cutoff, prompt injection, and their causes |
| 15 | Tool Use | Tool definitions, tool_use / tool_result, MCP |
| 16 | Harness & Agents | Agent loop, permissions, memory, compaction, subagents, hooks |
| 17 | Glossary | About 55 terms, each linked to its section |
| 18 | Quiz | 10 questions; answers are saved in localStorage |

## Live site

https://epatel.github.io/the-llm-tutorial/ (served by GitHub Pages from the `main` branch)

## Running

No build step and no server needed. Open `index.html` in a browser (`file://` works). Fonts and highlight.js load from CDNs when you are online.

For a local HTTP preview:

```sh
python3 -m http.server 8000    # http://localhost:8000
```

## Files

```
index.html         # the tutorial: inline CSS, DOM shell, and the sections array
overview.html      # the animated overview: one SVG world that grows from a neuron to an agent
theme.js           # color tokens (copy of the shared tutorials theme.js, plus the `llm` accent)
scenes/core.js     # the scene player: frame, controls, narration, autoplay on screen
scenes/model.js    # sections 1 to 4: generation loop, neuron, network, gradient descent, backprop
scenes/text.js     # sections 5 to 9: BPE, tokenizer, embeddings, attention, Transformer, sampling
scenes/system.js   # sections 10 to 16: pretraining, context window, where the context lives, agent loop
favicon.svg        # the icon (favicon.ico and apple-touch-icon.png are made from it)
```
