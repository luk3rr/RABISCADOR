# Phase check — Inception (firefox-extension)

## 1. Inventário

| Artefato | Estado |
|---|---|
| requirements.md (1.1, 1.3, 1.4, 2.3, 2.4) | ✓ |
| design.md (1.6, 2.2, 2.5, 2.6, 2.7, 2.8) | ✓ |
| tasks.md (2.9, comando aprovado) | ✓ |
| mockups/bar.html (8 estados) | ✓ |
| backlog.md | ✓ |

## 2. Rastreabilidade (FR/NFR → história → Unit → tarefas)

| Item | História | Unit | Tarefas |
|---|---|---|---|
| FR-1 | US-1 | UNIT-1 | T-1.6, T-1.7, T-1.9 |
| FR-2 | US-1, US-4 | UNIT-4 | T-4.2, T-4.3, T-4.6 |
| FR-3, FR-4 | US-2, US-4 | UNIT-3 | T-3.2, T-3.3, T-3.4 |
| FR-5 | US-5 | UNIT-3 | T-2.2, T-3.4 |
| FR-6 | US-5 | UNIT-5 | T-2.1, T-5.1–T-5.3, T-5.5 |
| FR-7 | US-6 | UNIT-3 | T-2.5, T-3.5 |
| FR-8 | US-5, US-6 | UNIT-5 | T-2.4, T-5.2, T-5.4 |
| FR-9 | US-7 | UNIT-3 | T-2.9, T-3.6 |
| FR-10, FR-11, FR-18 | US-2, US-3 | UNIT-3 | T-2.6, T-3.3, T-3.7, T-3.8 |
| FR-12 | US-8 | UNIT-3 | T-3.1, T-8.1 |
| FR-13, FR-14 | US-8 | UNIT-7 | T-2.8, T-7.1–T-7.4, T-7.6 |
| FR-15, FR-16 | US-9 | UNIT-6 | T-6.1–T-6.5 |
| FR-17 | US-1 | UNIT-4 | T-2.7, T-4.4 |
| FR-19, FR-20 | US-10, US-4 | UNIT-4 | T-4.1, T-4.2 |
| NFR-1 | — | UNIT-1 | T-1.5, T-1.6 |
| NFR-2 | — | UNIT-9 | T-9.2 |
| NFR-3 | — | UNIT-7 | T-7.5 |
| NFR-4 | — | UNIT-3 | T-2.3, T-3.2 |
| NFR-5, NFR-6, NFR-10 | — | UNIT-8 | T-8.3, T-8.4 |
| NFR-7, NFR-9 | — | UNIT-4 | T-4.1, T-4.5 |
| NFR-8 | — | UNIT-1 | T-1.2–T-1.4 |
| NFR-11, NFR-13 | — | UNIT-9 | T-9.1, T-9.5 |
| NFR-12 | — | UNIT-7 | T-7.1 |

Sem órfãos: todo FR/NFR tem história (quando de usuário) ou Unit e tarefa; toda história cita FR; DAG acíclico; toda Unit tem tarefas com teste nomeado.

## 3. Consistência

Termos e IDs iguais entre os três arquivos. Duas notas registradas: o comando de verificação inclui `make test-firefox` desde a UNIT-1 (por isso o harness nasce lá, não na UNIT-8); a prática de longo prazo "commit direto na main" convive com o trabalho em `pacu` desta intent (integra só com autorização).

## 4. Veredito

**PASS.**
