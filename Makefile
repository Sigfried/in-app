# Deploy the absorbed apps' live sites. Run from this directory, not from
# apps/*: an app's own deploy target pushes to in-app's origin.

.PHONY: help deploy-dmvd deploy-vs-hub

help:  ## List targets
	@command grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | sed 's/:.*## /\t/'

deploy-dmvd:  ## Build dmvd, push to Sigfried/dynamic-model-var-docs gh-pages
	pnpm run deploy:app dmvd

deploy-vs-hub:  ## Build vs-hub, push to Sigfried/vs-hub gh-pages (bump version first)
	@v=$$(sed -n 's/.*SOURCE_APPLICATION_VERSION = "\([^"]*\)".*/\1/p' apps/vs-hub/frontend/src/env.js); \
	 printf 'vs-hub version is "%s" (apps/vs-hub/frontend/src/env.js). Bumped? [y/N] ' "$$v"; \
	 read ans; [ "$$ans" = y ] || { echo "Bump SOURCE_APPLICATION_VERSION, then rerun."; exit 1; }
	pnpm run deploy:app vs-hub
