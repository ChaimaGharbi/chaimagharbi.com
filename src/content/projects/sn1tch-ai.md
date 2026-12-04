---
title: Sn1tch-AI
summary: Ask your CI/CD pipelines, logs and metrics questions in plain language.
stat: "~30%"
statLabel: faster troubleshooting
tools: [mcp, langgraph, faiss, loki, jenkins]
order: 3
page: true
---

Sn1tch-AI was our end-of-year project (PFA) at INSAT, as a team, finished in June 2025. The idea: when something breaks, a DevOps engineer shouldn't have to jump between Jenkins, Grafana, Prometheus and the database to find out why. They ask one question in a chat, and an AI agent goes and gets the answer from the right tool.

## How it works

<svg class="diagram" viewBox="0 0 820 300" role="img" aria-label="The engineer asks in a chat, an agent picks tools from five MCP servers (Jenkins, Loki, Prometheus, database, Elasticsearch) or a corrective RAG service"><defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="arrowhead" d="M0,0 L10,5 L0,10 z"/></marker></defs><rect class="box" x="10" y="110" width="120" height="54" rx="6"/><text class="title" x="22" y="132">Chat (Gradio)</text><text class="small" x="22" y="150">the engineer asks</text><path class="arrow" d="M130,137 L168,137"/><rect class="box key" x="172" y="96" width="150" height="82" rx="6"/><text class="title" x="184" y="118">Agent</text><text class="small" x="184" y="136">LangGraph ReAct agent,</text><text class="small" x="184" y="151">gpt-4o on Azure,</text><text class="small" x="184" y="166">picks the tools</text><path class="arrow" d="M322,137 L392,32"/><rect class="box key" x="396" y="8" width="190" height="48" rx="6"/><text class="title" x="408" y="30">Jenkins MCP</text><text class="small" x="408" y="48">jobs, builds, console logs</text><path class="arrow" d="M322,137 L392,86"/><rect class="box key" x="396" y="62" width="190" height="48" rx="6"/><text class="title" x="408" y="84">Loki MCP</text><text class="small" x="408" y="102">question → LogQL → logs</text><path class="arrow" d="M322,137 L392,140"/><rect class="box" x="396" y="116" width="190" height="48" rx="6"/><text class="title" x="408" y="138">Prometheus MCP</text><text class="small" x="408" y="156">PromQL on metrics</text><path class="arrow" d="M322,137 L392,194"/><rect class="box" x="396" y="170" width="190" height="48" rx="6"/><text class="title" x="408" y="192">Database MCP</text><text class="small" x="408" y="210">Postgres schema + SQL</text><path class="arrow" d="M322,137 L392,248"/><rect class="box" x="396" y="224" width="190" height="48" rx="6"/><text class="title" x="408" y="246">Elasticsearch MCP</text><text class="small" x="408" y="264">indices and documents</text><rect class="box" x="620" y="110" width="190" height="54" rx="6"/><text class="title" x="632" y="132">Corrective RAG</text><text class="small" x="632" y="150">docs, then the web if needed</text><path class="arrow" d="M247,178 L247,288 L715,288 L715,168"/><text class="small" x="620" y="30">filled: the parts I built first</text></svg>
<p class="figcap">One agent, one MCP server per tool. The agent reads the question and decides which tools to call.</p>

Each tool sits behind its own **MCP server**. MCP (Model Context Protocol) is a standard way to give an AI agent tools: the server says "here are my tools and what they do", and the agent calls them when it needs them. So adding a new source doesn't change the agent, you just plug in another server.

Everything runs with Docker Compose: Jenkins, Loki with Alloy to collect the logs, Grafana, Prometheus, Postgres, Elasticsearch and all the MCP servers. Every agent run was traced with LangSmith, so we could see which tools it called and why.

## What I built: the Jenkins and Loki servers

I started with these two, then we all worked on the rest together.

**Jenkins.** Tools to look at jobs, builds and their console output. Questions like "show me the failed builds from today" or "find the deployment pipeline" don't use the exact job names, so I embed every job and build description (sentence-transformers) and search them by meaning with a FAISS index. For a failed build, the server pulls out a short error summary from the console log, so the agent doesn't have to read thousands of lines.

**Loki.** Logs are queried in LogQL, and nobody wants to write LogQL by hand during an incident. So the server turns the question into a LogQL query with an LLM (LLaMA on Groq), with strict rules: only the labels that really exist, error levels as text filters, and a known pattern for "which container has the most errors". It runs the query on Loki and gives the agent the most relevant log lines.

## The corrective RAG

For questions about documentation, we built a corrective RAG together.

<svg class="diagram" viewBox="0 0 820 170" role="img" aria-label="Corrective RAG: retrieve, grade, and if the documents are weak rewrite the question and search the web before answering"><defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="arrowhead" d="M0,0 L10,5 L0,10 z"/></marker></defs><rect class="box" x="10" y="30" width="140" height="56" rx="6"/><text class="title" x="22" y="52">Retrieve</text><text class="small" x="22" y="70">from the docs</text><rect class="box key" x="170" y="30" width="140" height="56" rx="6"/><text class="title" x="182" y="52">Grade</text><text class="small" x="182" y="70">are they relevant?</text><rect class="box" x="330" y="30" width="140" height="56" rx="6"/><text class="title" x="342" y="52">Rewrite</text><text class="small" x="342" y="70">a better question</text><rect class="box" x="490" y="30" width="140" height="56" rx="6"/><text class="title" x="502" y="52">Web search</text><text class="small" x="502" y="70">Tavily</text><rect class="box" x="650" y="30" width="140" height="56" rx="6"/><text class="title" x="662" y="52">Answer</text><text class="small" x="662" y="70">from what is left</text><path class="arrow" d="M150,58 L166,58"/><path class="arrow" d="M310,58 L326,58"/><path class="arrow" d="M470,58 L486,58"/><path class="arrow" d="M630,58 L646,58"/><path class="arrow" d="M240,86 C250,128 700,128 718,90"/><text class="small" x="400" y="156">good enough: answer directly</text></svg>
<p class="figcap">If the retrieved documents aren't good enough, it doesn't guess: it rewrites the question and looks on the web.</p>

A normal RAG answers from whatever it retrieved, even if it's off topic. Here a grader checks the documents first. If they don't really answer the question, the question gets rewritten and searched on the web (Tavily) before answering.

## Result

A teammate compared how long troubleshooting took over several tests, and it was about **30% faster** with Sn1tch-AI.
