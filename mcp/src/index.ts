import express from "express";
import { z } from "zod";
import { QdrantClient } from "@qdrant/js-client-rest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

type OllamaEmbedResponse = {
  embeddings?: number[][];
  embedding?: number[];
};

const PORT = Number(process.env.MCP_PORT ?? 8787);

const QDRANT_URL = process.env.QDRANT_URL ?? "http://qdrant:6333";
const QDRANT_COLLECTION = process.env.QDRANT_COLLECTION ?? "obsidian_markdown";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL ?? "http://host.docker.internal:11434";
const OLLAMA_EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text";

const qdrant = new QdrantClient({
  url: QDRANT_URL,
});

async function generateEmbedding(input: string): Promise<number[]> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OLLAMA_EMBED_MODEL,
      input,
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama embedding error: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as OllamaEmbedResponse;

  if (data.embeddings?.[0]) {
    return data.embeddings[0];
  }

  if (data.embedding) {
    return data.embedding;
  }

  throw new Error("Ollama did not return an embedding.");
}

function extractText(payload: Record<string, unknown> | null | undefined): string {
  if (!payload) {
    return "";
  }

  if (typeof payload.text === "string") {
    return payload.text;
  }

  if (typeof payload._node_content === "string") {
    try {
      const parsed = JSON.parse(payload._node_content);

      if (typeof parsed.text === "string") {
        return parsed.text;
      }

      return payload._node_content;
    } catch {
      return payload._node_content;
    }
  }

  return "";
}

function buildFilter(vault?: string) {
  if (!vault) {
    return undefined;
  }

  return {
    must: [
      {
        key: "vault",
        match: {
          value: vault,
        },
      },
    ],
  };
}

async function searchKnowledge(params: {
  query: string;
  vault?: string;
  limit: number;
}) {
  const embedding = await generateEmbedding(params.query);

  const results = await qdrant.search(QDRANT_COLLECTION, {
    vector: embedding,
    limit: params.limit,
    with_payload: true,
    with_vector: false,
    filter: buildFilter(params.vault),
  });

  return results.map((result, index) => {
    const payload = result.payload ?? {};
    const text = extractText(payload);

    return [
      `# Result ${index + 1}`,
      `Score: ${result.score}`,
      `Vault: ${String(payload.vault ?? "unknown")}`,
      `Path: ${String(payload.path ?? payload.filename ?? "unknown")}`,
      "",
      text,
    ].join("\n");
  });
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "obsidian-knowledge-mcp",
    version: "1.0.0",
  });

  server.registerTool(
    "search_knowledge",
    {
      title: "Search Obsidian Knowledge",
      description:
        "Search the local Obsidian Markdown knowledge base indexed in Qdrant. Use this before answering questions about architecture, DDD, Symfony, projects, or company knowledge.",
      inputSchema: {
        query: z.string().min(1).describe("Search query."),
        vault: z.string().optional().describe("Optional vault filter: Koreef, Minus, or SASU."),
        limit: z.number().min(1).max(20).optional().describe("Maximum number of chunks. Default: 8."),
      },
    },
    async ({ query, vault, limit }) => {
      const results = await searchKnowledge({
        query,
        vault,
        limit: limit ?? 8,
      });

      if (results.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: "No relevant Obsidian knowledge found.",
            },
          ],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: results.join("\n\n---\n\n"),
          },
        ],
      };
    },
  );

  return server;
}

const app = express();
app.use(express.json({ limit: "10mb" }));

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "obsidian-knowledge-mcp",
    qdrantUrl: QDRANT_URL,
    collection: QDRANT_COLLECTION,
    ollamaBaseUrl: OLLAMA_BASE_URL,
    embedModel: OLLAMA_EMBED_MODEL,
  });
});

app.post("/mcp", async (req, res) => {
  try {
    const server = createServer();

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error(error);

    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: error instanceof Error ? error.message : "Internal server error",
        },
        id: null,
      });
    }
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Obsidian MCP server listening on http://0.0.0.0:${PORT}/mcp`);
});
