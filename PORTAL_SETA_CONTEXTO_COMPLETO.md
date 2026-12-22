# 🏛️ CONTEXTO MESTRE E HISTÓRICO COMPLETO — PORTAL SETA
> **Instrução para o Antigravity no PC de Casa:**  
> Ao iniciar uma nova conversa no PC de casa, envie:  
> *"Estou continuando o desenvolvimento do Portal SETA no meu PC de casa. Leia o arquivo PORTAL_SETA_CONTEXTO_COMPLETO.md na raiz e continue o suporte de onde paramos."*

---

## 📌 1. Visão Geral e Identidade do Projeto
* **Nome Oficial da Instituição:** Seminário Teológico Aliança (SETA)
* **Nome Oficial da Plataforma:** Portal SETA
* **Curso Principal:** Bacharel em Teologia
* **Lema Oficial:** *"Conhecer · Servir · Glorificar"*
* **Campanha Vigente:** Matrículas Abertas — Turma 2027 (com turmas 2026 ativas)
* **Contatos da Secretaria:** (24) 99906-5611 | (24) 99837-2729
* **Paleta de Cores Oficial:**
  * Fundo Noturno / Navy Profundo: `#070d1e` e `#0b132b`
  * Dourado Institucional / Ouro Nobre: `#d4af37`, `#b8860b`, `#f3e5ab`
  * Textos: Slate claro (`#f1f5f9` / `#ffffff`) e acentos dourados
* **Tipografia:** Serifada clássica (`Cinzel` / `Cinzel Decorative` / serif) para títulos e sans-serif limpa para textos.
* **Símbolo Oficial:** Cruz Céltica em anel dourado com a Pomba da Paz na base (extraído diretamente do cartaz oficial do SETA em `public/portal_seta_symbol.png` e `public/portal_seta_crest.jpg`, perfeitamente centralizado sem textos na logo).

---

## 🛠️ 2. Arquitetura Técnica e Repositório
* **Repositório GitHub:** `https://github.com/Zinnxs/seta-plataforma.git` (Branch: `main`)
* **Stack:** React 19, Vite 8, Tailwind CSS 4, Lucide React, Supabase JS Client (`@supabase/supabase-js`), `oxlint`.
* **Hospedagem / Deploy:** Vercel (`seta-plataforma.vercel.app` ou similar).
* **Backup no Google Drive:** Pasta `Portal SETA` (ID: `1_Zj3cAC22pb96OoUvociviU-U-ibLZFv`) na conta `leonardojoseoliv@gmail.com`.
* **Principais Arquivos da Expansão Acadêmica:**
  * `src/pages/student/StudentDisciplineRoom.jsx` — Sala completa da disciplina para o aluno (Notas e Frequência, Trabalhos, Aulas e Links, Fórum).
  * `src/pages/student/StudentApp.jsx` — Tela inicial `"Minhas Matérias"` + menu enxuto + integração com sala da matéria e calendário.
  * `src/pages/student/StudentInternshipView.jsx` — Solicitação de horas de estágio com folha opcional e cálculo 2×.
  * `src/pages/admin/AdminInternshipView.jsx` — Aprovação/rejeição exclusiva pela Direção, ajuste de horas e lançamento direto.
  * `src/components/CalendarView.jsx` e `src/pages/admin/AdminCalendarView.jsx` — Calendário Semestral compartilhado e CRUD administrativo.
  * `src/components/DisciplineForum.jsx` — Fórum por disciplina com fixação e moderação.
  * `src/components/LessonList.jsx` e `src/pages/professor/ProfessorLessons.jsx` — Suporte ao tipo `"Link / Material"` (`kind: 'link'`).
  * `src/components/EvaluationConfig.jsx` e `src/pages/professor/ProfessorEvaluation.jsx` — Bloqueio de edição de `passingGrade` para professores (`canEditPassingGrade={false}`).

---

## 👥 3. Perfis de Usuário e Credenciais Padrão
1. **Direção Geral (Admin):**
   * **Login:** `admin@seta.com`
   * **Senha:** `setaadmin987`
   * **Permissões:** Acesso total — Gerenciamento de alunos e professores, diários de matérias, definição exclusiva da nota mínima (`passingGrade`), aprovação/rejeição exclusiva de horas de estágio, gestão do Calendário Semestral, moderação de fóruns das disciplinas, documentos de matrícula, publicação e exclusão de avisos no Mural Oficial, e configuração do banco de dados Supabase.
2. **Professor:**
   * **Login exemplo:** `carlos.teologia@seta.com`
   * **Senha padrão:** `seta123`
   * **Permissões:** Lançar notas/faltas, editar distribuição dos 10,0 pontos, limite de faltas e regra de recuperação (sem permissão para alterar a média mínima `passingGrade`), registrar aulas gravadas, ao vivo e `"Link / Material"`, cadastrar trabalhos, moderar/fixar tópicos no Fórum da matéria e consultar o Calendário Semestral. *(Observação: professores não possuem tela de aprovação de estágio.)*
3. **Aluno:**
   * **Login exemplo:** `marcos.aluno@seta.com`
   * **Senha padrão:** `seta123`
   * **Permissões:** Tela inicial `"Minhas Matérias"` com acesso à Sala da Matéria (Notas e Frequência, Trabalhos, Aulas e Links, Fórum), Boletim Oficial com impressão, Calendário Semestral, solicitação/acompanhamento de Horas de Estágio (com anexo opcional), Mural de Avisos e Documentos de Matrícula (quando aplicável à turma).

---

## 🗄️ 4. Banco de Dados e Sincronização Híbrida (Supabase + Local)
* **Arquivo SQL Completo:** `supabase_schema.sql` na raiz do projeto (e na pasta `02_Banco_de_Dados_Supabase` do Google Drive).
* **Migração Incremental (Dezembro/2026):** `docs/supabase_migration_2026_12.sql` (pronto para colar no SQL Editor do Supabase em bancos já existentes; garante colunas de `seta_internships`, cria `seta_calendar_events` e `seta_forum_topics` com RLS/políticas públicas e `GRANT` para `anon` e `authenticated`).
* **Backup Automatizado:** `scripts/backup-supabase.js` atualizado para exportar todas as 13 tabelas abaixo.
* **Tabelas do Sistema:**
  * `seta_users`: Usuários (id, name, email, password, role, title, enrollment, course, year).
  * `seta_disciplines`: Matérias (id, code, name, professor_id, workload, passing_grade, max_absences, recovery_rule, grades_closed, status, evaluations JSONB).
  * `seta_grades`: Notas e faltas (discipline_id, student_id, scores JSONB, recovery, absences).
  * `seta_assignments`: Trabalhos (id, discipline_id, evaluation_id, title, description, due_date, submission_type, destination_email, custom_instructions, submissions JSONB).
  * `seta_lessons`: Aulas, transmissões e links externos (id, discipline_id, module, title, date, duration, kind [`gravada` | `ao_vivo` | `link`], url, summary, materials JSONB).
  * `seta_announcements`: Mural de avisos da Direção (id, date, author, title, content, important).
  * `seta_pre_registrations`: Pré-cadastro de alunos.
  * `seta_enrollment_docs_config` e `seta_student_documents`: Configuração e envios de documentos de matrícula.
  * `seta_internship_config` e `seta_internships`: Metas e registros de estágio supervisionado (regra 2×, status `em_analise` | `aprovado` | `rejeitado`, folha opcional no bucket `seta-trabalhos`).
  * `seta_calendar_events`: Eventos institucionais do Calendário Semestral (id, title, category, date, end_date, time, location, description, target_audience, created_by).
  * `seta_forum_topics`: Tópicos e respostas do Fórum por disciplina (id, discipline_id, author_id, author_name, author_role, title, content, pinned, replies JSONB).
  * `storage.buckets`: Bucket `seta-trabalhos` público (15MB por arquivo) para uploads de trabalhos, documentos de matrícula e folhas de estágio.
* **Modo Híbrido:**
  * Se Supabase estiver conectado: sincroniza automaticamente em tempo real com PostgreSQL (`StoreProvider` em `src/lib/store.jsx`).
  * Se Supabase não estiver configurado: opera integralmente em cache local do navegador (`localStorage` na chave `seta-prod-v5`), com fallback seguro em memória/ObjectURL para arquivos e normalização de caches antigos.
  * A URL do Supabase possui sanitização automática para evitar erros de PostgREST `Invalid path specified in request URI.`.

---

## 🌟 5. Funcionalidades Implementadas
1. **Sala da Matéria do Aluno (`StudentDisciplineRoom`) e Menu Enxuto (`StudentApp`):**
   * **"Minhas Matérias"** passou a ser a tela inicial do aluno, exibindo cards das disciplinas com filtro por status (`Em Andamento`, `Concluídas`, `Futuras`, `Todas`), pontuação acumulada, trabalhos pendentes, quantidade de aulas/links e tópicos no fórum.
   * Ao abrir uma matéria, o aluno acessa 4 abas integradas: **Notas e Frequência**, **Trabalhos** (envio/substituição via modal), **Aulas e Links** e **Fórum**.
   * Menu lateral do aluno enxuto para: `Minhas Matérias`, `Boletim Oficial`, `Calendário Semestral`, `Horas de Estágio`, `Mural de Avisos` e `Documentos de Matrícula` (condicional à turma/ano exigido).
2. **Boletim Oficial Preservado (`StudentReportCard`):**
   * **Decisão explícita:** O layout, lógica e impressão do **Boletim Oficial** foram mantidos intactos nesta etapa; a implementação do novo modelo oficial ficou guardada para uma etapa futura.
   * **Modelo oficial recebido e salvo em:** `docs/Boletim_Oficial_Seminario_SETA.docx` (e cópia em `c:\Users\HSJB\Documents\Portal Seta\Boletim_Oficial_Seminario_SETA.docx`).
   * **Especificação visual do modelo (referência para implementação futura):**
     * Cabeçalho com brasão do SETA à esquerda, **SEMINÁRIO TEOLÓGICO ALIANÇA** / **CURSO LIVRE EM TEOLOGIA** / **CONHECER. SERVIR. GLORIFICAR.**, linha divisória dourada e título **BOLETIM ACADÊMICO**.
     * Bloco de identificação (fundo azul-marinho nos rótulos): `Aluno`, `Matrícula`, `Turma`, `Ano/Período`.
     * Tabela com colunas `N°`, `DISCIPLINA`, `C.H.`, `NOTA FINAL`, `FREQ. %`, `SITUAÇÃO` (15 linhas numeradas `01`–`15`).
     * Nota de critérios: `Critérios acadêmicos: média mínima 7,0 | frequência mínima 75%`.
     * Faixa de resumo: `Média geral`, `Frequência geral (%)`, `Situação`.
     * Campo `Observações:` (2 linhas), assinaturas `Secretaria Acadêmica` e `Diretor Acadêmico`, e rodapé `Seminário Teológico Aliança`.
3. **Trava da Média Mínima (`passingGrade`) para Professores:**
   * Em `EvaluationConfig.jsx` e `ProfessorEvaluation.jsx`, o campo `Nota somada mínima` fica bloqueado (`canEditPassingGrade={false}`) com ícone de cadeado e aviso `"Definida exclusivamente pela Direção"`.
   * Professores continuam editando livremente os 10,0 pontos entre avaliações, o limite de faltas (`maxAbsences`) e a regra de recuperação (`recoveryRule`).
   * Apenas a Direção (`AdminApp.jsx` → `AdminDisciplinesView`) edita `passingGrade` (`canEditPassingGrade={true}`).
4. **Estágio Supervisionado com Aprovação Exclusiva da Direção:**
   * **Aluno (`StudentInternshipView.jsx`):** Solicita horas via botão `"Solicitar Horas de Estágio"` (título, categoria ministerial, local, supervisor, data, duração em minutos ou horas com prévia 2× e upload opcional da folha assinada em PDF/imagem). Solicitações entram como `em_analise` e **não somam** na barra de progresso até aprovação. O aluno acompanha `Todas`, `Em Análise`, `Aprovadas` e `Rejeitadas` (com justificativa).
   * **Direção (`AdminInternshipView.jsx`):** Única responsável por aprovar ou rejeitar horas (professor não tem acesso). Aba `"Pendentes de Aprovação"` com contador, visualização/download da folha anexada, aprovação com opção de ajuste de horas, rejeição com justificativa obrigatória e lançamento direto (com anexo opcional).
5. **Calendário Semestral (`CalendarView.jsx` e `AdminCalendarView.jsx`):**
   * Direção cadastra, edita e exclui eventos institucionais (`Início / Fim de Semestre`, `Feriado / Recesso`, `Semana de Provas`, `Evento / Culto`, `Administrativo`) com período (`date`/`endDate`), horário, local e público-alvo (`todos`, `alunos`, `professores`).
   * Alunos e Professores visualizam em grade mensal interativa e lista cronológica do mês com filtros por categoria, mesclando automaticamente datas de entrega dos trabalhos (`dueDate`) e datas de aulas/links (`date`).
6. **Links Externos em Aulas (`ProfessorLessons.jsx` e `LessonList.jsx`):**
   * Adicionado o tipo `kind: 'link'` (`"Link / Material"`) para o professor publicar apostilas no Google Drive, PDFs, artigos e referências com validação segura (`http:`/`https:`) e botão direto `"Abrir link"`.
7. **Fórum por Disciplina (`DisciplineForum.jsx`):**
   * Disponível na Sala da Matéria do Aluno, no menu `"Fórum da matéria"` do Professor (`ProfessorApp.jsx`) e na aba `"Fórum da Matéria"` na gestão de disciplina da Direção (`AdminApp.jsx`).
   * Alunos, professor da disciplina e Direção criam tópicos e respondem; professor da matéria e Direção fixam/desafixam tópicos e moderam qualquer postagem; autores podem excluir seus próprios tópicos e respostas.
8. **Arquivo de Matérias, Mural de Avisos, Pré-Cadastro e Identidade Visual:**
   * Matérias organizadas por status (`em_andamento`, `concluida`, `futura`), Mural de Avisos controlado pela Direção, formulário externo de pré-cadastro (`docs/Formulario_Cadastro_Alunos_Google_Forms.md`) e logo oficial centralizado (`/portal_seta_symbol.png` e `/portal_seta_crest.jpg`).

---

## 🚀 6. Como Rodar no Computador de Casa
1. Clonar repositório:
   ```bash
   git clone https://github.com/Zinnxs/seta-plataforma.git
   cd seta-plataforma
   ```
2. Instalar dependências:
   ```bash
   npm install
   ```
3. Iniciar servidor local:
   ```bash
   npm run dev
   ```
4. Build de produção para testes:
   ```bash
   npm run build
   ```
