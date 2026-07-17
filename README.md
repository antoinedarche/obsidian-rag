# Obsidian Knowledge RAG

> A private, local-first RAG pipeline that turns your Obsidian Markdown vaults into searchable knowledge for MCP-compatible AI assistants.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Docker](https://img.shields.io/badge/runtime-Docker-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![Ollama](https://img.shields.io/badge/AI-Ollama-black?logo=ollama)](https://ollama.com/)

Your notes stay on your machine. The project scans Markdown from one or more Obsidian vaults, creates local embeddings with Ollama, stores them in Qdrant, and exposes semantic search through a Streamable HTTP MCP server.

![Architecture of Obsidian Knowledge RAG](asset/architecture.png)

## Why this project?

- **Local-first** — no cloud service or external API is required.
- **Obsidian-native** — Markdown is the source of truth; the vault is mounted read-only.
- **Semantic search** — retrieve meaningfully related notes, not just keyword matches.
- **MCP-ready** — connect an AI coding assistant or any compatible MCP client to your knowledge base.
- **Multi-vault aware** — the first-level vault folder is preserved as metadata and can be used as a search filter.

## How it works

```text
Obsidian vaults (.md)
        │
        ▼
Python indexer · LlamaIndex · SentenceSplitter
        │  local embeddings via Ollama
        ▼
Qdrant vector database
        │
        ▼
MCP HTTP server → your AI assistant → grounded answers
```

The indexer reads `*.md` files only and skips common non-content directories such as `.obsidian`, `.git`, `node_modules`, and `.trash`. Each document keeps useful metadata: vault name, relative path, filename, and note title.

## Stack

| Component | Role |
| --- | --- |
| [Obsidian](https://obsidian.md/) | Local Markdown knowledge base |
| Python + LlamaIndex | Markdown ingestion, chunking, and vector indexing |
| [Ollama](https://ollama.com/) | Local embedding model (`nomic-embed-text` by default) |
| [Qdrant](https://qdrant.tech/) | Vector storage and similarity search |
| TypeScript + Express | Streamable HTTP MCP server |
| Docker Compose | Reproducible local runtime |

## Prerequisites

- Docker Desktop (or Docker Engine with Compose)
- [Ollama](https://ollama.com/) running on the host machine
- An Obsidian vault containing Markdown notes

Pull the default embedding model before starting:

```bash
ollama pull nomic-embed-text
```

## Quick start

1. Clone the repository and create a local configuration file:

   ```bash
   git clone <your-repository-url>
   cd obsidian-rag
   ```

2. Create `.env` at the project root:

   ```dotenv
   # Folder that contains one or more Obsidian vault directories
   OBSIDIAN_ROOT=/absolute/path/to/your/Obsidian

   # Persistent Qdrant data location
   QDRANT_DATA_PATH=/absolute/path/to/obsidian-rag/data
   QDRANT_COLLECTION=obsidian_markdown

   # Must match a model already installed in Ollama
   OLLAMA_EMBED_MODEL=nomic-embed-text
   ```

   The directory mounted by `OBSIDIAN_ROOT` is read-only inside Docker. If it contains `Work/`, `Personal/`, and `Research/`, those names become the available vault filters.

3. Start Qdrant and the MCP server:

   ```bash
   make up
   ```

4. Index your Markdown notes:

   ```bash
   make index
   ```

5. Check that the MCP service is ready:

   ```bash
   make mcp-health
   ```

The services are then available locally:

| Service | Address |
| --- | --- |
| MCP endpoint | `http://localhost:8787/mcp` |
| MCP health check | `http://localhost:8787/health` |
| Qdrant dashboard | `http://localhost:6333/dashboard` |
| Qdrant REST API | `http://localhost:6333` |
| Qdrant gRPC API | `localhost:6334` |

## Connect an MCP client

Register the Streamable HTTP endpoint in your MCP-compatible client:

```text
http://localhost:8787/mcp
```

The server provides one tool:

| Tool | Description |
| --- | --- |
| `search_knowledge` | Searches indexed Obsidian content. Accepts `query`, optional `vault`, and optional `limit` (1–20; default 8). |

Example request parameters:

```json
{
  "query": "How does the DDD layer work in Symfony?",
  "vault": "Work",
  "limit": 5
}
```

The MCP server returns the most relevant chunks with their score, vault, and original note path. Your AI assistant can use that context to compose its answer with its configured local LLM.

## Everyday commands

```bash
make build        # Build Docker images
make up           # Start Qdrant and MCP server
make index        # Run the Markdown indexer once
make logs         # Follow all service logs
make mcp-logs     # Follow MCP server logs
make mcp-health   # Inspect the MCP health endpoint
make collections  # List Qdrant collections
make qdrant       # Open the Qdrant dashboard
make rebuild      # Rebuild and restart services
make down         # Stop services
```

## Project structure

```text
.
├── asset/architecture.png       # System architecture
├── compose.yaml                 # Qdrant, indexer, and MCP service definitions
├── indexer/
│   ├── index_markdown.py        # Markdown discovery and vector indexing
│   └── Dockerfile
├── mcp/
│   ├── src/index.ts             # HTTP MCP server and Qdrant search tool
│   └── Dockerfile
└── Makefile                     # Day-to-day commands
```

## Notes on data and privacy

- Qdrant persists its index in `QDRANT_DATA_PATH`.
- The Obsidian vault is never modified by the containers.
- Indexing is manual: re-run `make index` after changing notes.
- The embedding model used during indexing must remain compatible with the model used by the MCP server for querying. Use the same `OLLAMA_EMBED_MODEL` for both.

## License

Distributed under the [MIT License](LICENSE).
