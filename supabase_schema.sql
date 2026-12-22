-- =========================================================================
-- ESQUEMA DO BANCO DE DADOS SUPABASE (POSTGRESQL) - SEMINÁRIO TEOLÓGICO ALIANÇA (SETA)
-- Copie e cole este script completo no "SQL Editor" do seu painel Supabase
-- e clique no botão verde "RUN" (Executar).
-- =========================================================================

-- 1. Tabela de Usuários (Alunos, Professores e Administradores)
CREATE TABLE IF NOT EXISTS seta_users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL DEFAULT 'seta123',
  role TEXT NOT NULL CHECK (role IN ('aluno', 'professor', 'admin')),
  title TEXT,
  enrollment TEXT,
  course TEXT DEFAULT 'Bacharel em Teologia',
  year TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Garante colunas necessárias
ALTER TABLE seta_users ADD COLUMN IF NOT EXISTS password TEXT DEFAULT 'seta123';
ALTER TABLE seta_users ADD COLUMN IF NOT EXISTS course TEXT DEFAULT 'Bacharel em Teologia';

-- 2. Tabela de Disciplinas e Critérios de Soma de Pontos
CREATE TABLE IF NOT EXISTS seta_disciplines (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  professor_id TEXT NOT NULL,
  course TEXT NOT NULL DEFAULT 'Bacharel em Teologia',
  workload INT NOT NULL DEFAULT 60,
  schedule TEXT,
  passing_grade NUMERIC NOT NULL DEFAULT 7.0,
  max_absences INT NOT NULL DEFAULT 15,
  recovery_rule TEXT NOT NULL DEFAULT 'substitui_menor',
  grades_closed BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'em_andamento', -- 'em_andamento', 'concluida', 'futura'
  evaluations JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Garante a coluna status caso a tabela já tenha sido criada anteriormente
ALTER TABLE seta_disciplines ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'em_andamento';

-- 3. Tabela de Notas e Faltas (Pontuação Somada com corte mínimo de 7,0 pts)
CREATE TABLE IF NOT EXISTS seta_grades (
  discipline_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  recovery NUMERIC,
  absences INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (discipline_id, student_id)
);

-- 4. Tabela de Trabalhos e Atividades Acadêmicas
CREATE TABLE IF NOT EXISTS seta_assignments (
  id TEXT PRIMARY KEY,
  discipline_id TEXT NOT NULL,
  evaluation_id TEXT,
  title TEXT NOT NULL,
  description TEXT,
  due_date TEXT NOT NULL,
  submission_type TEXT NOT NULL DEFAULT 'upload', -- 'upload' | 'email' | 'custom'
  destination_email TEXT,
  custom_instructions TEXT,
  submissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Garante colunas na tabela de trabalhos caso já exista
ALTER TABLE seta_assignments ADD COLUMN IF NOT EXISTS submission_type TEXT DEFAULT 'upload';
ALTER TABLE seta_assignments ADD COLUMN IF NOT EXISTS destination_email TEXT;
ALTER TABLE seta_assignments ADD COLUMN IF NOT EXISTS custom_instructions TEXT;

-- 5. Tabela de Aulas, Videoaulas e Apostilas
CREATE TABLE IF NOT EXISTS seta_lessons (
  id TEXT PRIMARY KEY,
  discipline_id TEXT NOT NULL,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  duration TEXT,
  kind TEXT NOT NULL DEFAULT 'gravada',
  url TEXT,
  summary TEXT,
  materials JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Tabela de Mural de Avisos da Direção
CREATE TABLE IF NOT EXISTS seta_announcements (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  author TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  important BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Tabela de Formulário de Pré-Cadastro de Alunos (Forms)
CREATE TABLE IF NOT EXISTS seta_pre_registrations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password TEXT NOT NULL,
  phone TEXT,
  year TEXT DEFAULT '1º ano',
  course TEXT DEFAULT 'Bacharel em Teologia',
  turma TEXT DEFAULT 'Turma 2027',
  status TEXT DEFAULT 'pendente',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Tabela de Configuração Global de Documentos de Matrícula
CREATE TABLE IF NOT EXISTS seta_enrollment_docs_config (
  id TEXT PRIMARY KEY DEFAULT 'global-config',
  required_years JSONB NOT NULL DEFAULT '["2027"]'::jsonb,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. Tabela de Documentos de Matrícula Enviados pelos Alunos
CREATE TABLE IF NOT EXISTS seta_student_documents (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  doc_type_id TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INT,
  status TEXT NOT NULL DEFAULT 'em_analise', -- 'em_analise', 'aprovado', 'rejeitado'
  notes TEXT,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE (student_id, doc_type_id)
);

-- =========================================================================
-- PERMISSÕES E POLÍTICAS DE ACESSO LIVRE (RLS PARA ANON E AUTHENTICATED)
-- =========================================================================

ALTER TABLE seta_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_disciplines ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_pre_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_enrollment_docs_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_student_documents ENABLE ROW LEVEL SECURITY;

-- 10. Configuração Global e Metas Individuais de Estágio Supervisionado
CREATE TABLE IF NOT EXISTS seta_internship_config (
  id TEXT PRIMARY KEY DEFAULT 'global-internship-config',
  default_target_hours NUMERIC NOT NULL DEFAULT 100,
  student_targets JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Registros de Horas de Estágio Supervisionado (Regra 2x: Duração Real x 2)
CREATE TABLE IF NOT EXISTS seta_internships (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'pregacao',
  location TEXT NOT NULL,
  supervisor TEXT,
  date TEXT NOT NULL,
  real_duration_minutes NUMERIC NOT NULL DEFAULT 30,
  requested_hours NUMERIC NOT NULL DEFAULT 1,
  approved_hours NUMERIC,
  status TEXT NOT NULL DEFAULT 'em_analise',
  file_url TEXT,
  file_name TEXT,
  file_size NUMERIC,
  student_notes TEXT,
  review_notes TEXT,
  created_by TEXT DEFAULT 'aluno',
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Tabela de Eventos do Calendário Semestral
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

-- 13. Tabela de Fórum por Disciplina (Tópicos + Respostas JSONB)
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

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER TABLE seta_internship_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_internships ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE seta_forum_topics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access seta_users" ON seta_users;
CREATE POLICY "Public access seta_users" ON seta_users FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_disciplines" ON seta_disciplines;
CREATE POLICY "Public access seta_disciplines" ON seta_disciplines FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_grades" ON seta_grades;
CREATE POLICY "Public access seta_grades" ON seta_grades FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_assignments" ON seta_assignments;
CREATE POLICY "Public access seta_assignments" ON seta_assignments FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_lessons" ON seta_lessons;
CREATE POLICY "Public access seta_lessons" ON seta_lessons FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_announcements" ON seta_announcements;
CREATE POLICY "Public access seta_announcements" ON seta_announcements FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_pre_registrations" ON seta_pre_registrations;
CREATE POLICY "Public access seta_pre_registrations" ON seta_pre_registrations FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_enrollment_docs_config" ON seta_enrollment_docs_config;
CREATE POLICY "Public access seta_enrollment_docs_config" ON seta_enrollment_docs_config FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_student_documents" ON seta_student_documents;
CREATE POLICY "Public access seta_student_documents" ON seta_student_documents FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_internship_config" ON seta_internship_config;
CREATE POLICY "Public access seta_internship_config" ON seta_internship_config FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_internships" ON seta_internships;
CREATE POLICY "Public access seta_internships" ON seta_internships FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_calendar_events" ON seta_calendar_events;
CREATE POLICY "Public access seta_calendar_events" ON seta_calendar_events FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access seta_forum_topics" ON seta_forum_topics;
CREATE POLICY "Public access seta_forum_topics" ON seta_forum_topics FOR ALL TO public USING (true) WITH CHECK (true);

-- =========================================================================
-- BUCKET DE ARMAZENAMENTO DE ARQUIVOS (SUPABASE STORAGE)
-- =========================================================================

-- Criação do Bucket 'seta-trabalhos' público para anexos e documentos reais
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'seta-trabalhos', 
  'seta-trabalhos', 
  true, 
  15728640, -- Limite de 15MB por arquivo
  ARRAY[
    'application/pdf', 
    'application/msword', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 
    'application/octet-stream', 
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 15728640;

-- Políticas de acesso para upload e leitura de trabalhos no Storage
DROP POLICY IF EXISTS "Public upload seta-trabalhos" ON storage.objects;
CREATE POLICY "Public upload seta-trabalhos" ON storage.objects
  FOR INSERT TO public WITH CHECK (bucket_id = 'seta-trabalhos');

DROP POLICY IF EXISTS "Public update seta-trabalhos" ON storage.objects;
CREATE POLICY "Public update seta-trabalhos" ON storage.objects
  FOR UPDATE TO public USING (bucket_id = 'seta-trabalhos') WITH CHECK (bucket_id = 'seta-trabalhos');

DROP POLICY IF EXISTS "Public read seta-trabalhos" ON storage.objects;
CREATE POLICY "Public read seta-trabalhos" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'seta-trabalhos');

-- =========================================================================
-- CARGA INICIAL: APENAS O USUÁRIO DA DIREÇÃO
-- =========================================================================

INSERT INTO seta_users (id, name, email, password, role, title, course, year) VALUES
  ('adm-1', 'Direção Geral do SETA', 'admin@seta.com', 'setaadmin987', 'admin', 'Direção', 'Bacharel em Teologia', NULL)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  email = EXCLUDED.email,
  password = EXCLUDED.password;

INSERT INTO seta_announcements (id, date, author, title, content, important) VALUES
  ('ann-init', to_char(now(), 'YYYY-MM-DD'), 'Direção Geral', 'Ambiente Acadêmico SETA Oficial',
   'Plataforma oficial ativa. Cadastre os professores, os alunos e as matérias do Bacharel em Teologia no painel da Direção.', true)
ON CONFLICT (id) DO NOTHING;
