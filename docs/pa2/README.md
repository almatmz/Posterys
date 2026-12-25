# PA2 — Project Plan, Requirements and Design (Individual Package)

- **Project:** Posterys — Development of an Intelligent Computer Vision System for Preliminary Posture Analysis and Strain Prevention
- **Student:** Diana Sabulla (SE-2401, `240687@astanait.edu.kz`)
- **Supervisor:** Talapiden Kulash
- **Repository Branch:** <https://github.com/almatmz/Posterys/tree/docs/pa2-diana>
- **Assessment Mode:** Individual project (course assignments in SE-2401 are completed individually; technical codebase and diploma scope are shared with the Posterys graduation team)
- **Date:** 24 December 2026

> **Scope note:** In the Capstone Project course, deliverables are evaluated per group, whereas graduation-project teammates belong to other academic groups (SE-2413 and SE-2419). This `docs/pa2/` package fulfills all **PA2 Individual Project** requirements (Components A–I) for Diana Sabulla while maintaining strict architectural, contractual, and code-level alignment with the live `almatmz/Posterys` repository (snapshot `e02e661`, including Diana's merged POST-16 upload/quality scaffold and POST-19 frame-quality gate).

---

## Component Index (PA2 Section 6.1)

| PA2 Component | Individual Minimum | Complete File in `docs/pa2/` | Summary Placement in IEEE Report |
| :--- | :--- | :--- | :--- |
| **A. Software Requirements Specification (SRS)** | >= 8 FR, >= 2 NFR (delivered: **12 FR + 6 NFR**) | [`component-a-srs.md`](component-a-srs.md) | Section III (Requirements) |
| **B. Product Backlog** | All requirements prioritized & estimated in hours | [`component-b-backlog.md`](component-b-backlog.md) | Section III (Requirements) |
| **C. Risk Register** | >= 4 risks, response plans for top 2 (delivered: **6 risks**, top 3 full plans + all 6 triggers/actions, KZT financial math) | [`component-c-risk-register.md`](component-c-risk-register.md) | Section VIII (Project Management) |
| **D. Architecture Diagrams** | Context, Container, Sequence, Data Model | [`component-d-architecture.md`](component-d-architecture.md) + [`diagrams/`](diagrams/) | Section IV (Architecture and Design: Fig. 1 & Fig. 2) |
| **E. Architecture Decision Records (ADRs)** | >= 2 records, >= 2 options each (delivered: **3 ADRs**) | [`component-e-adrs.md`](component-e-adrs.md) | Section IV (Architecture and Design) |
| **F. Proof of Concept (PoC)** | Running code + >= 2 automated tests (delivered: **127 passing automated tests**) | [`component-f-poc.md`](component-f-poc.md) | Section IV (Architecture and Design) |
| **G. Effort Estimate & Sprint Plan** | Weekly hours by name, Must <= capacity, MTR & Final Defense dates | [`component-g-sprint-plan.md`](component-g-sprint-plan.md) | Section I.B (Updated Scope) & Section VIII (Project Management) |
| **H. Traceability Table** | All requirements linked to backlog, component, test | [`component-h-traceability.md`](component-h-traceability.md) | Section III (Requirements) |
| **I. Standards Mapping & AI Use Statement** | ISO 29148, ISO 42010, National check with supervisor, AI Use | [`component-i-standards-ai.md`](component-i-standards-ai.md) | Section IX (Limitations & Ethical Issues), AI Use Statement, References |
| **J. Design Review Presentation** | 9 slides (5-minute individual defense) | Submitted in LMS (9-slide deck, 5-min Design Review) | Submitted separately with report |

---

## Daily Checkpoint Log (PA2 Table 3)

| Day | Target Deliverable | Repository Evidence / Package File |
| :--- | :--- | :--- |
| Day 1 | Draft of SRS (Component A) | `docs/pa2/component-a-srs.md` |
| Day 2 | Final SRS and prioritized backlog (Components A & B) | `docs/pa2/component-a-srs.md`, `docs/pa2/component-b-backlog.md` |
| Day 3 | Risk register and first decision record (Components C & E) | `docs/pa2/component-c-risk-register.md`, `docs/pa2/component-e-adrs.md` (ADR-001) |
| Day 4 | Architecture diagrams and remaining ADRs (Components D & E) | `docs/pa2/component-d-architecture.md`, [`diagrams/`](diagrams/), `docs/pa2/component-e-adrs.md` (ADR-002, ADR-003) |
| Day 5 | Proof of concept that runs (Component F) | `apps/client/src/features/quality/`, `apps/api/app/media/`, `docs/pa2/component-f-poc.md` (PR #4 `8d7381d`, PR #8 `e02e661`) |
| Day 6 | Automated tests, effort estimate, sprint plan, traceability (Components F, G, H) | `apps/client/src/tests/frame-quality.test.ts` (25 tests), `apps/api/tests/test_media_quality.py`, `component-g-sprint-plan.md`, `component-h-traceability.md` |
| Day 7 | Standards mapping, AI Use Statement, completed report and slides (Component I & J) | `docs/pa2/component-i-standards-ai.md`, `overleaf/main.tex`, `slides/PA2_Design_Review_Diana_Sabulla.pptx` |
