---
description: Diretrizes de projeto, caminhos e invariantes do Portal SETA (Seminário Teológico Aliança)
---

# Portal SETA — Regras do Workspace

## 1. Localização do Código e Contexto
- Esta pasta (`c:\Users\HSJB\Documents\Portal Seta`) contém os documentos PDF institucionais de referência.
- O repositório real do código-fonte (React 19 + Vite 8 + Tailwind CSS 4 + Supabase) fica em:
  `C:\Users\HSJB\.gemini\antigravity\scratch\seta-plataforma`
- Antes de iniciar grandes alterações, leia `PORTAL_SETA_CONTEXTO_COMPLETO.md` na raiz do repositório para alinhar o estado atual do projeto.

## 2. Invariantes de Negócio e Permissões
- **Critérios de Avaliação:** o Professor pode editar distribuição dos `10,0` pontos, limite de faltas (`maxAbsences`) e regra de recuperação (`recoveryRule`), mas **não** pode editar a média mínima (`passingGrade`) — exclusiva da Direção.
- **Estágio Supervisionado:** alunos podem enviar solicitações (anexo da folha de estágio é opcional); **somente a Direção** aprova, rejeita ou lança horas diretamente (professores não possuem tela de estágio). Barras de progresso e totais contabilizam **estritamente** registros com `status === 'aprovado'`.
- **Fórum por Matéria:** alunos, professor da disciplina e Direção podem criar tópicos e responder; professor da disciplina e Direção podem fixar/desafixar e moderar postagens.

## 3. Banco de Dados, Modo Híbrido e Verificação
- Sempre preserve o **modo híbrido** (Supabase PostgreSQL/Storage + fallback funcional em `localStorage`).
- Ao adicionar tabelas ou colunas, atualize simultaneamente:
  1. `supabase_schema.sql` (schema completo),
  2. Um script SQL incremental idempotente em `docs/` para o SQL Editor do Supabase,
  3. `scripts/backup-supabase.js` (lista de tabelas de backup),
  4. `PORTAL_SETA_CONTEXTO_COMPLETO.md`.
- Antes de concluir qualquer alteração de código, execute `npm run lint` e `npm run build` no repositório.
- Para novas ideias/mudanças com decisões em aberto, alinhe requisitos com perguntas curtas (estilo `/grill-me`) antes de implementar.
