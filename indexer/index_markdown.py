import os
from pathlib import Path

import qdrant_client

from llama_index.core import Document, StorageContext, VectorStoreIndex, Settings
from llama_index.core.node_parser import SentenceSplitter
from llama_index.embeddings.ollama import OllamaEmbedding
from llama_index.vector_stores.qdrant import QdrantVectorStore


OBSIDIAN_ROOT = Path(os.getenv("OBSIDIAN_ROOT", "/vaults"))
QDRANT_URL = os.getenv("QDRANT_URL", "http://qdrant:6333")
QDRANT_COLLECTION = os.getenv("QDRANT_COLLECTION", "obsidian_markdown")
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://host.docker.internal:11434")
OLLAMA_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")

IGNORED_DIRS = {
    ".obsidian",
    ".git",
    "node_modules",
    ".trash",
}


def is_ignored(path: Path) -> bool:
    return any(part in IGNORED_DIRS for part in path.parts)


def detect_vault(relative_path: Path) -> str:
    return relative_path.parts[0] if relative_path.parts else "unknown"


def read_markdown_documents() -> list[Document]:
    documents: list[Document] = []

    for path in OBSIDIAN_ROOT.rglob("*.md"):
        if is_ignored(path):
            continue

        relative_path = path.relative_to(OBSIDIAN_ROOT)
        vault = detect_vault(relative_path)

        content = path.read_text(encoding="utf-8", errors="ignore").strip()

        if not content:
            continue

        documents.append(
            Document(
                text=content,
                metadata={
                    "vault": vault,
                    "path": str(relative_path),
                    "filename": path.name,
                    "stem": path.stem,
                    "source": "obsidian",
                },
            )
        )

    return documents


def main() -> None:
    print(f"Reading markdown files from: {OBSIDIAN_ROOT}")

    documents = read_markdown_documents()
    print(f"Found {len(documents)} markdown document(s).")

    if not documents:
        print("No markdown documents found.")
        return

    Settings.embed_model = OllamaEmbedding(
        model_name=OLLAMA_EMBED_MODEL,
        base_url=OLLAMA_BASE_URL,
        embed_batch_size=16,
    )

    Settings.node_parser = SentenceSplitter(
        chunk_size=800,
        chunk_overlap=120,
    )

    client = qdrant_client.QdrantClient(
        url=QDRANT_URL,
    )

    vector_store = QdrantVectorStore(
        client=client,
        collection_name=QDRANT_COLLECTION,
    )

    storage_context = StorageContext.from_defaults(
        vector_store=vector_store,
    )

    VectorStoreIndex.from_documents(
        documents,
        storage_context=storage_context,
        show_progress=True,
    )

    print(f"Indexation finished into Qdrant collection: {QDRANT_COLLECTION}")


if __name__ == "__main__":
    main()
