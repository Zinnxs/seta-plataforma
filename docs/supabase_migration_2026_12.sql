-- =========================================================================
-- MIGRAÇÃO INCREMENTAL SUPABASE (DEZEMBRO/2026) - PORTAL SETA
-- Copie e cole este script no "SQL Editor" do seu painel Supabase e execute.
-- Script idempotente: seguro para rodar em bancos novos ou já existentes.
-- =========================================================================

-- 1. Garantir colunas em seta_internships para bancos criados anteriormente
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS student_id TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'pregacao';
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS supervisor TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS date TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS real_duration_minutes NUMERIC DEFAULT 30;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS requested_hours NUMERIC DEFAULT 1;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS approved_hours NUMERIC;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'em_analise';
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS file_url TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS file_name TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS file_size NUMERIC;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS student_notes TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS review_notes TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS created_by TEXT DEFAULT 'aluno';
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS seta_internships ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Tabela de Eventos do Calendário Semestral
CREATE TABLE IF NOT EXISTS seta_calendar_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'evento', -- 'semestre' | 'feriado' | 'provas' | 'evento' | 'administrativo'
  date TEXT NOT NULL,                      -- YYYY-MM-DD (data inicial)
  end_date TEXT,                           -- YYYY-MM-DD (opcional, para períodos/semanas)
  time TEXT,                               -- Ex.: '19h30'
  location TEXT,
  description TEXT,
  target_audience TEXT NOT NULL DEFAULT 'todos', -- 'todos' | 'alunos' | 'professores'
  created_by TEXT DEFAULT 'Direção Geral',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabela de Fórum por Disciplina (Tópicos + Respostas JSONB)
CREATE TABLE IF NOT EXISTS seta_forum_topics (
  id TEXT PRIMARY KEY,
  discipline_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL CHECK (author_role IN ('aluno', 'professor', 'admin')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT false,
  replies JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. RLS e Políticas de Acesso Público (padrão do Portal SETA)
ALTER TABLE seta_calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_forum_topics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access seta_calendar_events" ON seta_calendar_events;
CREATE POLICY "Public access seta_calendar_events" ON seta_calendar_events FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_forum_topics" ON seta_forum_topics;
CREATE POLICY "Public access seta_forum_topics" ON seta_forum_topics FOR ALL TO public USING (true) WITH CHECK (true);

-- 5. Permissões no schema public para anon e authenticated
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
