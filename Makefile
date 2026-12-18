# agriculture — Makefile
# Тонкая обёртка над yarn (Node 24 из .nvmrc, Yarn 4). `make help` — цели.

SHELL := /usr/bin/env bash
.DEFAULT_GOAL := help

YARN ?= yarn

.PHONY: help node-check install dev build preview test type-check data-extract check clean ux-snapshot

help: ## список целей
	@printf "\n agriculture — команды\n\n"
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) \
	  | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'
	@printf "\n"

node-check: ## Node соответствует .nvmrc (нужен Node 24)
	@node -e "const fs=require('node:fs');const w=fs.readFileSync('.nvmrc','utf8').trim().split('.')[0];const h=process.versions.node.split('.')[0];if(w!==h){console.error('✗ Node '+process.versions.node+' ≠ .nvmrc ('+fs.readFileSync('.nvmrc','utf8').trim()+'). nvm use');process.exit(1);}console.log('✓ Node '+process.versions.node);"

install: node-check ## установить зависимости (yarn install)
	$(YARN) install

dev: node-check ## dev-сервер Vite
	$(YARN) dev

build: node-check ## type-check + vite build
	$(YARN) build

preview: ## предпросмотр собранного бандла
	$(YARN) preview

test: ## vitest (эталоны reqs.md)
	$(YARN) test

type-check: ## TypeScript без эмита
	$(YARN) type-check

data-extract: ## data.xlsx → src/data/*.json
	python3 scripts/extract_case_data.py

check: type-check test build ## type-check + тесты + сборка

ux-snapshot: ## текстовые UX-слепки всех экранов → docs/ux/latest/MERGED.md
	$(YARN) build
	python3 scripts/ux-snapshot.py

clean: ## удалить артефакты сборки
	rm -rf dist coverage node_modules/.vite .vite
