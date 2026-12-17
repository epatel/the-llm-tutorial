# How an LLM Works: From Neurons to Agents

An interactive, single-page HTML tutorial that explains what a large language model is, how it is built and trained, and how a harness turns it into an agent. The goal: give enough understanding of the model to work well with agentic setups such as Claude Code.

The format follows the tutorials at https://rpi5.memention.net/tutorials/ (sidebar navigation, keyboard paging, Mermaid diagrams, dark / light theme, quiz).

## Contents

| # | Section | Topics |
|---|---------|--------|
| 0 | Introduction | Overview and reading path |
| 1 | The Big Picture | Model, weights, parameters, inference server, harness |
| 2 | Neural Networks | Neuron, weights, bias, activation function, layers (widget) |
| 3 | Loss & Gradient Descent | Loss, cross-entropy, gradient, learning rate, batch, epoch, optimizer (widget) |
| 4 | Backpropagation | Chain rule, forward / backward pass, autograd |
| 5 | Tokens | Tokenizer, BPE, token IDs, special tokens (widget) |
| 6 | Embeddings | Embedding table, vector space, position, RAG |
| 7 | Attention | Query / key / value, softmax, causal mask, multi-head (widget) |
| 8 | The Transformer | Blocks, MLP, residual stream, normalization, logits, MoE |
| 9 | Generating Text | Autoregressive loop, temperature, top-k / top-p, prefill, KV cache (widget) |
| 10 | Pretraining | Next-token prediction, data, scaling laws, base model |
| 11 | Post-Training | SFT, RLHF, Constitutional AI, verifiable rewards, reasoning models |
| 12 | Context Window | Chat format, system prompt, statelessness, in-context learning |
| 13 | Inference | Hosted vs local, quantization, TTFT, tokens per second |
| 14 | Limits | Hallucination, knowledge cutoff, prompt injection, and their causes |
| 15 | Tool Use | Tool definitions, tool_use / tool_result, MCP |
| 16 | Harness & Agents | Agent loop, permissions, memory, compaction, subagents, hooks |
| 17 | Glossary | About 55 terms, each linked to its section |
| 18 | Quiz | 10 questions; answers are saved in localStorage |

## Running

No build step and no server needed. Open `index.html` in a browser (`file://` works). Fonts, highlight.js, and Mermaid load from CDNs when you are online.

For a local HTTP preview:

```sh
python3 -m http.server 8000    # http://localhost:8000
```

## Files

```
index.html   # the tutorial: inline CSS, DOM shell, widgets, and the sections array
theme.js     # color tokens (copy of the shared tutorials theme.js, plus the `llm` accent)
```
