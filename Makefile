.PHONY: help build up down restart logs index mcp mcp-logs mcp-health collections qdrant clean rebuild

help:
	@echo "Commands:"
	@echo "  make build        Build Docker images"
	@echo "  make up           Start Qdrant and MCP"
	@echo "  make down         Stop services"
	@echo "  make restart      Restart services"
	@echo "  make rebuild      Rebuild and restart services"
	@echo "  make logs         Show all logs"
	@echo "  make index        Run Obsidian Markdown indexer"
	@echo "  make mcp          Start MCP service"
	@echo "  make mcp-logs     Show MCP logs"
	@echo "  make mcp-health   Check MCP health"
	@echo "  make collections  List Qdrant collections"
	@echo "  make qdrant       Open Qdrant dashboard"
	@echo "  make clean        Stop and remove orphan containers"

build:
	docker compose build

up:
	docker compose up -d qdrant obsidian-mcp

down:
	docker compose down

restart: down up

rebuild:
	docker compose up -d --build qdrant obsidian-mcp

logs:
	docker compose logs -f

index:
	docker compose run --rm obsidian-indexer

mcp:
	docker compose up -d obsidian-mcp

mcp-logs:
	docker compose logs -f obsidian-mcp

mcp-health:
	curl http://localhost:8787/health | jq

collections:
	curl http://localhost:6333/collections | jq

qdrant:
	open http://localhost:6333/dashboard

clean:
	docker compose down --remove-orphans
