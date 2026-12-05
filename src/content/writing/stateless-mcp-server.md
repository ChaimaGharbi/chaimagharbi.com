---
title: MCP dropped sessions. My debugging tool didn't.
date: 2026-12-04T19:00:00+01:00
description: I wanted to prove my MCP server works without sessions. The proof took an old download, a hidden setting and two copies of the server.
tags: [ai engineering, mcp]
draft: false
---

I'm building ai-radar, one place for AI news. It collects new releases, papers, models and blog posts from many sources, links the ones that belong together, and answers questions about them with sources. The first piece is an MCP server (a program that gives an AI model tools it can call). It has one tool: you give it a GitHub repo and it tells you the latest release.

In July MCP changed more than it ever had. The new version, [`2026-07-28`](https://modelcontextprotocol.io/specification/2026-07-28/changelog), removed sessions. I wanted my server built for that version, and I wanted to prove it. The proof took longer than the tool.

## What changed in July?

Before, the client and the server started with a handshake. The client sent `initialize`, the server answered, and from then on both remembered each other. That memory is a session, and every message carried its id. So every message had to reach the same machine, the one that remembered you.

Now every request carries everything the server needs: the protocol version and what the client can do, in a field called `_meta`. No handshake, no session. Any copy of the server can answer any request.

## The tool

It's called `get_latest_release`. It takes one string, either `owner/name` or a github.com link, the way models already write repos. Inside, every spelling becomes lowercase `owner/name`. GitHub doesn't care about uppercase, but my database will.

There's also an `include_prereleases` option. GitHub's [`/releases/latest`](https://docs.github.com/en/rest/releases/releases#get-the-latest-release) skips betas, and the MCP Python SDK spent its whole v2 migration in betas. A radar built on "latest" would have seen nothing for weeks.

On real GitHub with no token, a release comes back in about 400 ms. A repo that doesn't exist takes 563 ms, because a 404 can mean "no such repo" or "no releases yet", and only a second call can tell.

## The Inspector said LEGACY

To test a server without a model I used the MCP Inspector (a tool where you pick the tool and type the arguments yourself, so you play the model).

First surprise: I asked for `@latest` and got version 2.13.0. `npx` was reusing an old download. Deleting `~/.npm/_npx` fixed it.

Second surprise: on 2.16.0 the server card still said `MCP 2025-11-25`, the message list had a **LEGACY** badge, and the first message was `initialize`. The old handshake.

![MCP Inspector connected with the old protocol: LEGACY badge, MCP 2025-11-25, initialize first](/images/writing/stateless-mcp-server/00-legacy-protocol.png)
<p class="figcap">My first connection. Version 2.16.0, but the card says 2025-11-25 and the first message is the old handshake.</p>

My server was fine. I sent it `server/discover` by hand and it only listed `2026-07-28`. The Inspector chose the old protocol on its own. It has a setting called [Protocol Era](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/protocol-eras), and the default is `legacy`, on purpose, so it doesn't probe servers behind your back. I set it to `modern`, not `auto`. `auto` falls back to the old protocol when something fails, so a success wouldn't prove anything.

![MCP Inspector connected with the new protocol: MODERN badge, MCP 2026-07-28, server/discover first](/images/writing/stateless-mcp-server/01-modern-protocol.png)
<p class="figcap">Same server, Protocol Era set to modern. The first message is <code>server/discover</code>, and there's no <code>initialize</code> anywhere.</p>

## Is it really stateless?

Over stdio (the Inspector starts the server itself and talks to it through its input and output) there's one process and one client. Nothing to forget, so nothing to prove. So the server runs over HTTP too. I started two copies, one on port 8001 and one on 8002, and sent each request to a different copy. Then I did the same with sessions turned on.

<svg class="diagram" viewBox="0 0 640 228" role="img" aria-label="Two copies of the same server. With sessions, copy A hands out a session and copy B answers 404 because it never heard of it. Without sessions, both copies answer 200.">
  <text class="small" x="155" y="16" text-anchor="middle">with sessions (old)</text>
  <text class="small" x="485" y="16" text-anchor="middle">no sessions (2026-07-28)</text>
  <line x1="320" y1="4" x2="320" y2="220" stroke="var(--line)"/>
  <rect x="100" y="30" width="110" height="32" rx="6" fill="none" stroke="var(--line)"/>
  <text class="small" x="155" y="50" text-anchor="middle">client</text>
  <rect x="30" y="150" width="110" height="32" rx="6" fill="none" stroke="var(--line)"/>
  <text class="small" x="85" y="170" text-anchor="middle">copy A :8011</text>
  <rect x="170" y="150" width="110" height="32" rx="6" fill="none" stroke="var(--line)"/>
  <text class="small" x="225" y="170" text-anchor="middle">copy B :8012</text>
  <line x1="155" y1="62" x2="85" y2="150" stroke="var(--line)"/>
  <line x1="155" y1="62" x2="225" y2="150" stroke="var(--line)" stroke-dasharray="4 4"/>
  <text class="small" x="100" y="102" text-anchor="end">initialize</text>
  <text class="small" x="100" y="116" text-anchor="end">tools/list</text>
  <text class="small" x="210" y="102" text-anchor="start">tools/list</text>
  <text class="small" x="210" y="116" text-anchor="start">same session</text>
  <rect class="c-part" x="40" y="196" width="12" height="12" rx="2"/>
  <text class="small" x="58" y="206" text-anchor="start">200, session</text>
  <rect class="c-comp" x="180" y="196" width="12" height="12" rx="2"/>
  <text class="small" x="198" y="206" text-anchor="start">404, no session</text>
  <rect x="430" y="30" width="110" height="32" rx="6" fill="none" stroke="var(--line)"/>
  <text class="small" x="485" y="50" text-anchor="middle">client</text>
  <rect x="360" y="150" width="110" height="32" rx="6" fill="none" stroke="var(--line)"/>
  <text class="small" x="415" y="170" text-anchor="middle">copy A :8001</text>
  <rect x="500" y="150" width="110" height="32" rx="6" fill="none" stroke="var(--line)"/>
  <text class="small" x="555" y="170" text-anchor="middle">copy B :8002</text>
  <line x1="485" y1="62" x2="415" y2="150" stroke="var(--line)"/>
  <line x1="485" y1="62" x2="555" y2="150" stroke="var(--line)"/>
  <text class="small" x="430" y="102" text-anchor="end">discover</text>
  <text class="small" x="430" y="116" text-anchor="end">tools/call</text>
  <text class="small" x="540" y="102" text-anchor="start">tools/list</text>
  <rect class="c-part" x="370" y="196" width="12" height="12" rx="2"/>
  <text class="small" x="388" y="206" text-anchor="start">200</text>
  <rect class="c-part" x="510" y="196" width="12" height="12" rx="2"/>
  <text class="small" x="528" y="206" text-anchor="start">200</text>
</svg>
<p class="figcap">The same server, two copies, requests split between them. With sessions, copy B never heard of the session copy A handed out. Without them, either copy answers.</p>

With the new protocol every request worked, on either copy, and no answer had a session id. With sessions, copy B answered **404 "Session not found"**.

![Terminal output of the two-copies test: every call returns 200 with the new protocol, copy B returns 404 Session not found with the old one](/images/writing/stateless-mcp-server/05-two-copies.png)
<p class="figcap">The real run on my laptop. The tool call on copy A got <code>v2.3.0</code> from GitHub.</p>

Over [HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) the Inspector also shows the headers. Every request carries `mcp-protocol-version`, `mcp-method` and `mcp-name`, so a router can see which tool is called without reading the body.

![Request headers of a tools/call over HTTP: mcp-method, mcp-name and mcp-protocol-version](/images/writing/stateless-mcp-server/06-http-headers.png)
<p class="figcap">A <code>tools/call</code> over HTTP. The method, the tool name and the version are all on the envelope, and there's no session id.</p>

## A 200 is not a success

My call on a repo that doesn't exist came back with HTTP 200, and an error inside. That's normal in MCP. There are three layers, and each one fails its own way.

| Layer | What failed | What I got |
|---|---|---|
| transport | copy B didn't know the session | 404 |
| protocol | a gitlab link broke the input rules | refused before my code ran |
| tool | the repo doesn't exist | 200, with `isError: true` |

Mixing them up is how you retry something that will never work, or count a failed call as a success.

What I learned: the protocol changed in July, but the main tool to test it still starts in the old mode. So pin your versions, write them out instead of trusting `@latest`, and set the protocol era yourself. And read your own server's answers like a model would. Mine had four spaces of indentation inside the tool description.

Last test of the day, I asked my server for the latest release of its own repo. It said there wasn't one. It was right, a git tag isn't a GitHub release. I made a real one, asked again, and it said `v0.2.0`.

## Sources

- [MCP specification 2026-07-28: changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [The 2026-07-28 specification, on the MCP blog](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [MCP Inspector: protocol eras](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/protocol-eras)
- [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [GitHub REST API: get the latest release](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)
