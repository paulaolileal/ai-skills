# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- `agent-board-using-card` skill: use Agent Board's structured card fields (`prerequisiteCardId`, `prototypeFirst`, `priority`, `labels`, `packageName`, `planFirst`, `fileReferences`, `assignedUserId`) instead of writing that information as free text in `title`/`instructions`.
- `agent-board-mcp-essentials` skill: baseline habits for a card session with Agent Board MCP tools — use the known `cardId`/`projectId` directly, split oversized tasks into subcards, register human-only steps via `add_manual_actions`, post a final summary via `add_card_comment`, and check for an approved command template before running a repeated shell command.

## [2026-11-14]

### Added

- Initial skills: `design-architecture-docs`, `ai-knowledge-docs`, `reusable-scripts`, and `changelog-keeper`, migrated from the personal global `CLAUDE.md`.
