PORT ?= 8000

.PHONY: run open help

run:
	@echo "Starting Pokémon Battle Arena at http://localhost:$(PORT)"
	@python3 -m http.server $(PORT)

open:
	@open index.html

help:
	@echo "Available targets:"
	@echo "  make run [PORT=8000]  Start a local web server (default)"
	@echo "  make open             Open index.html directly in your default browser"
	@echo "  make help             Show this help message"
