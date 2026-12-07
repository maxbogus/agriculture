# agriculture — Makefile
# Тонкая обёртка над idea-to-spec-framework: гейты требований и рендер диаграмм.

SHELL := /bin/bash
.DEFAULT_GOAL := help

FRAMEWORK ?= $(HOME)/Repositories/frameworks/idea-to-spec-framework
RUN ?= agri-001
SPEC_OUT ?= $(CURDIR)/specs

.PHONY: help spec-check spec-run spec-dor spec-policy spec-gate spec-analytics spec-render spec-scaffold clean-png slides slides-check slides-pdf findings-check

help: ## показать список целей
	@printf "\n agriculture — команды\n\n"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'
	@printf "\nПеременные: FRAMEWORK=$(FRAMEWORK) RUN=$(RUN) SPEC_OUT=$(SPEC_OUT)\n\n"

spec-check: spec-run spec-dor spec-policy spec-gate ## все гейты требований

spec-run: ## согласованность прогона
	@$(MAKE) -C $(FRAMEWORK) check-run RUN=$(RUN) OUT_ROOT=$(SPEC_OUT)

spec-dor: ## полнота набора диаграмм
	@$(MAKE) -C $(FRAMEWORK) check-dor RUN=$(RUN) OUT_ROOT=$(SPEC_OUT) PROFILE=base

spec-policy: ## PII и секреты в артефактах
	@$(MAKE) -C $(FRAMEWORK) check-policy RUN=$(RUN) OUT_ROOT=$(SPEC_OUT)

spec-gate: ## вердикты гейтов по чеклистам
	@$(MAKE) -C $(FRAMEWORK) check-gate FILE=$(SPEC_OUT)/$(RUN)/validation-report.md

spec-analytics: ## метрики прогона
	@$(MAKE) -C $(FRAMEWORK) analytics RUN=$(RUN) OUT_ROOT=$(SPEC_OUT)

spec-render: ## диаграммы .mmd -> .png
	@$(MAKE) -C $(FRAMEWORK) render RUN=$(RUN) OUT_ROOT=$(SPEC_OUT)

spec-scaffold: ## пересоздать каркас (существующие файлы не перезаписываются)
	@$(MAKE) -C $(FRAMEWORK) scaffold RUN=$(RUN) OUT_ROOT=$(SPEC_OUT)

slides: ## дека CP1: открыть reveal.js (slides/index.html)
	@echo "Открыть в браузере: $(CURDIR)/slides/index.html"

slides-check: ## проверить деку (кол-во слайдов)
	@python3 scripts/build_slides.py --check

slides-pdf: ## собрать PDF деки -> docs/checkpoints/cp1/slides.pdf
	@python3 scripts/build_slides.py

findings-check: ## находки «противоречия»: эталон проходит, отклонённый прогон — нет
	@python3 scripts/check_findings.py docs/research/findings/accepted-2026-12-07.json
	@if python3 scripts/check_findings.py docs/research/findings/rejected-2026-12-07.json >/dev/null 2>&1; then \
		echo "FAIL: отклонённый прогон прошёл проверку — регрессия"; exit 1; \
	else \
		echo "OK: отклонённый прогон отбракован, как ожидалось"; \
	fi

clean-png: ## удалить отрендеренные PNG
	@rm -f $(SPEC_OUT)/$(RUN)/diagrams/*.png && echo "clean-png: PNG удалены"
