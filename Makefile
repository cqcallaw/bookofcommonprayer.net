DEPLOY_HOST ?= root@www.bookofcommonprayer.net
DEPLOY_PATH ?= /var/www/bookofcommonprayer.net
RSYNC_FLAGS ?= -az --delete --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r --info=stats2

.PHONY: check build serve sync sync-dry deploy

check:
	npm run check

build:
	npm run build

serve:
	npm run serve

sync:
	@test -f _site/index.html || { echo "_site/index.html missing; run 'make build' first." >&2; exit 1; }
	rsync $(RSYNC_FLAGS) _site/ $(DEPLOY_HOST):$(DEPLOY_PATH)/

sync-dry:
	@test -f _site/index.html || { echo "_site/index.html missing; run 'make build' first." >&2; exit 1; }
	rsync $(RSYNC_FLAGS) -n --itemize-changes _site/ $(DEPLOY_HOST):$(DEPLOY_PATH)/

deploy: check build sync
