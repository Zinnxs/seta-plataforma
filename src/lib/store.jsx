/**
 * Estado global do SETA (Seminário Teológico Aliança) com suporte Híbrido:
 * - Se Supabase estiver configurado: sincroniza diretamente com o banco PostgreSQL na nuvem.
 * - Se não estiver configurado: opera em cache localStorage local.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createSeed, DEFAULT_ENROLLMENT_DOCUMENTS } from '../data/seed';
import { supabase, isSupabaseConfigured, saveSupabaseCredentials, credentialsSource } from './supabase';

const DATA_KEY = 'seta-prod-v5';
const SESSION_KEY = 'seta-session-v5';

const Ctx = createContext(null);

function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback();
  } catch {
    return fallback();
  }
}

function loadInitialData() {
  const seed = createSeed();
  const parsed = loadLocal(DATA_KEY, () => null);
  if (!parsed || typeof parsed !== 'object') return seed;
  return {
    ...seed,
    ...parsed,
    enrollmentDocsConfig: parsed.enrollmentDocsConfig || seed.enrollmentDocsConfig,
    studentDocuments:
      parsed.studentDocuments && typeof parsed.studentDocuments === 'object' ? parsed.studentDocuments : {},
    internshipConfig: parsed.internshipConfig || seed.internshipConfig,
    internships: Array.isArray(parsed.internships) ? parsed.internships : [],
    calendarEvents: Array.isArray(parsed.calendarEvents) ? parsed.calendarEvents : [],
    forumTopics: Array.isArray(parsed.forumTopics) ? parsed.forumTopics : [],
  };
}

function mapCalendarEventFromDb(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category || 'evento',
    date: row.date,
    endDate: row.end_date || '',
    time: row.time || '',
    location: row.location || '',
    description: row.description || '',
    targetAudience: row.target_audience || 'todos',
    createdBy: row.created_by || 'Direção Geral',
    createdAt: row.created_at,
  };
}

function mapCalendarEventToDb(ev) {
  return {
    id: ev.id,
    title: ev.title,
    category: ev.category || 'evento',
    date: ev.date,
    end_date: ev.endDate || null,
    time: ev.time || null,
    location: ev.location || null,
    description: ev.description || null,
    target_audience: ev.targetAudience || 'todos',
    created_by: ev.createdBy || 'Direção Geral',
    created_at: ev.createdAt || new Date().toISOString(),
  };
}

function mapForumTopicFromDb(row) {
  return {
    id: row.id,
    disciplineId: row.discipline_id,
    authorId: row.author_id,
    authorName: row.author_name,
    authorRole: row.author_role,
    title: row.title,
    content: row.content,
    pinned: Boolean(row.pinned),
    replies: Array.isArray(row.replies) ? row.replies : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function mapForumTopicToDb(t) {
  return {
    id: t.id,
    discipline_id: t.disciplineId,
    author_id: t.authorId,
    author_name: t.authorName,
    author_role: t.authorRole,
    title: t.title,
    content: t.content,
    pinned: Boolean(t.pinned),
    replies: Array.isArray(t.replies) ? t.replies : [],
    created_at: t.createdAt || new Date().toISOString(),
    updated_at: t.updatedAt || new Date().toISOString(),
  };
}

export function StoreProvider({ children }) {
  const [data, setData] = useState(loadInitialData);
  const dataRef = useRef(data);
  const [session, setSession] = useState(() => loadLocal(SESSION_KEY, () => null));
  const [syncStatus, setSyncStatus] = useState(isSupabaseConfigured ? 'syncing' : 'local_only');
  const [lastSyncError, setLastSyncError] = useState(null);

  // Salva no cache local do navegador e mantém referência síncrona atualizada
  useEffect(() => {
    dataRef.current = data;
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }, [session]);

  // Carrega dados iniciais do Supabase se estiver configurado
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSyncStatus('local_only');
      return;
    }

    let isMounted = true;
    async function loadFromSupabase() {
      try {
        setSyncStatus('syncing');

        const [
          { data: usersData, error: uErr },
          { data: discData, error: dErr },
          { data: gradesData, error: gErr },
          { data: assignData, error: aErr },
          { data: lessonsData, error: lErr },
          { data: annData, error: anErr },
        ] = await Promise.all([
          supabase.from('seta_users').select('*'),
          supabase.from('seta_disciplines').select('*'),
          supabase.from('seta_grades').select('*'),
          supabase.from('seta_assignments').select('*'),
          supabase.from('seta_lessons').select('*'),
          supabase.from('seta_announcements').select('*'),
        ]);

        if (uErr) {
          console.error('Erro ao ler tabela seta_users do Supabase:', uErr);
          if (isMounted) {
            setSyncStatus('error');
            setLastSyncError(`Tabela seta_users: ${uErr.message}`);
          }
          return;
        }

        if (dErr) {
          console.error('Erro ao ler tabela seta_disciplines do Supabase:', dErr);
          if (isMounted) {
            setSyncStatus('error');
            setLastSyncError(`Tabela seta_disciplines: ${dErr.message}`);
          }
          return;
        }

        const professors = (usersData || [])
          .filter((u) => u.role === 'professor')
          .map((u) => ({ ...u, password: u.password || 'seta123' }));
        const admins = (usersData || [])
          .filter((u) => u.role === 'admin')
          .map((u) => ({ ...u, password: u.password || 'setaadmin987' }));
        const students = (usersData || [])
          .filter((u) => u.role === 'aluno')
          .map((u) => ({ ...u, password: u.password || 'seta123' }));

        const disciplines = (discData || []).map((d) => ({
          id: d.id,
          code: d.code,
          name: d.name,
          professorId: d.professor_id,
          course: d.course || 'Bacharel em Teologia',
          workload: d.workload,
          schedule: d.schedule,
          passingGrade: Number(d.passing_grade),
          maxAbsences: d.max_absences,
          recoveryRule: d.recovery_rule,
          gradesClosed: d.grades_closed,
          status: d.status || (d.grades_closed ? 'concluida' : 'em_andamento'),
          evaluations: d.evaluations || [],
        }));

        const grades = {};
        disciplines.forEach((d) => {
          grades[d.id] = {};
        });

        (gradesData || []).forEach((row) => {
          if (!grades[row.discipline_id]) grades[row.discipline_id] = {};
          grades[row.discipline_id][row.student_id] = {
            scores: row.scores || {},
            recovery: row.recovery !== null ? Number(row.recovery) : null,
            absences: row.absences || 0,
          };
        });

        // Preenche alunos sem nota registrada com objeto vazio
        disciplines.forEach((d) => {
          students.forEach((s) => {
            if (!grades[d.id][s.id]) {
              grades[d.id][s.id] = { scores: {}, recovery: null, absences: 0 };
            }
          });
        });

        const assignments = (assignData || []).map((a) => ({
          id: a.id,
          disciplineId: a.discipline_id,
          evaluationId: a.evaluation_id,
          title: a.title,
          description: a.description,
          dueDate: a.due_date,
          submissionType: a.submission_type || 'upload',
          destinationEmail: a.destination_email || null,
          customInstructions: a.custom_instructions || null,
          submissions: a.submissions || [],
        }));

        const lessons = (lessonsData || []).map((l) => ({
          id: l.id,
          disciplineId: l.discipline_id,
          module: l.module,
          title: l.title,
          date: l.date,
          duration: l.duration,
          kind: l.kind,
          url: l.url,
          summary: l.summary,
          materials: l.materials || [],
        }));

        const announcements = (annData || []).map((an) => ({
          id: an.id,
          date: an.date,
          author: an.author,
          title: an.title,
          content: an.content,
          important: an.important,
        }));

        // Carrega configuração de documentos de matrícula e envios dos alunos (com fallback seguro)
        let loadedDocsConfig = null;
        let loadedStudentDocs = {};

        try {
          const { data: cfgRow } = await supabase.from('seta_enrollment_docs_config').select('*').limit(1).maybeSingle();
          if (cfgRow) {
            loadedDocsConfig = {
              id: cfgRow.id || 'global-config',
              requiredYears: Array.isArray(cfgRow.required_years) ? cfgRow.required_years : ['2027'],
              documents: Array.isArray(cfgRow.documents) ? cfgRow.documents : DEFAULT_ENROLLMENT_DOCUMENTS,
            };
          }
        } catch (e) {
          console.warn('Tabela seta_enrollment_docs_config ainda não existe no Supabase.');
        }

        try {
          const { data: stdDocs } = await supabase.from('seta_student_documents').select('*');
          if (stdDocs && stdDocs.length > 0) {
            stdDocs.forEach((row) => {
              if (!loadedStudentDocs[row.student_id]) loadedStudentDocs[row.student_id] = {};
              loadedStudentDocs[row.student_id][row.doc_type_id] = {
                id: row.id,
                studentId: row.student_id,
                docTypeId: row.doc_type_id,
                fileUrl: row.file_url,
                fileName: row.file_name,
                fileSize: row.file_size,
                status: row.status,
                notes: row.notes,
                reviewedAt: row.reviewed_at,
                reviewedBy: row.reviewed_by,
                createdAt: row.created_at,
              };
            });
          }
        } catch (e) {
          console.warn('Tabela seta_student_documents ainda não existe no Supabase.');
        }

        // Carrega configuração de estágio supervisionado e registros de estágios (com fallback seguro)
        let loadedInternshipConfig = null;
        let loadedInternships = null;

        try {
          const { data: intCfgRow } = await supabase.from('seta_internship_config').select('*').limit(1).maybeSingle();
          if (intCfgRow) {
            loadedInternshipConfig = {
              id: intCfgRow.id || 'global-internship-config',
              defaultTargetHours: Number(intCfgRow.default_target_hours) || 100,
              studentTargets: intCfgRow.student_targets && typeof intCfgRow.student_targets === 'object' ? intCfgRow.student_targets : {},
            };
          }
        } catch (e) {
          console.warn('Tabela seta_internship_config ainda não existe no Supabase.');
        }

        try {
          const { data: intRows, error: intErr } = await supabase
            .from('seta_internships')
            .select('*')
            .order('created_at', { ascending: false });
          if (!intErr && Array.isArray(intRows)) {
            loadedInternships = intRows.map((row) => ({
              id: row.id,
              studentId: row.student_id,
              title: row.title,
              category: row.category || 'pregacao',
              location: row.location,
              supervisor: row.supervisor || '',
              date: row.date,
              realDurationMinutes: Number(row.real_duration_minutes) || Math.round((Number(row.requested_hours) || 1) * 30),
              requestedHours: Number(row.requested_hours) || 0,
              approvedHours: row.approved_hours !== null && row.approved_hours !== undefined ? Number(row.approved_hours) : null,
              status: row.status || 'em_analise',
              fileUrl: row.file_url || '',
              fileName: row.file_name || '',
              fileSize: Number(row.file_size) || 0,
              studentNotes: row.student_notes || '',
              reviewNotes: row.review_notes || '',
              createdBy: row.created_by || 'aluno',
              reviewedBy: row.reviewed_by || null,
              reviewedAt: row.reviewed_at || null,
              createdAt: row.created_at,
            }));
          }
        } catch (e) {
          console.warn('Tabela seta_internships ainda não existe no Supabase.');
        }

        // Carrega eventos do Calendário Semestral (com fallback seguro)
        let loadedCalendarEvents = null;
        try {
          const { data: calRows, error: calErr } = await supabase
            .from('seta_calendar_events')
            .select('*')
            .order('date', { ascending: true });
          if (!calErr && Array.isArray(calRows)) {
            loadedCalendarEvents = calRows.map(mapCalendarEventFromDb);
          }
        } catch {
          console.warn('Tabela seta_calendar_events ainda não existe no Supabase.');
        }

        // Carrega tópicos do Fórum por Disciplina (com fallback seguro)
        let loadedForumTopics = null;
        try {
          const { data: forumRows, error: forumErr } = await supabase
            .from('seta_forum_topics')
            .select('*')
            .order('created_at', { ascending: false });
          if (!forumErr && Array.isArray(forumRows)) {
            loadedForumTopics = forumRows.map(mapForumTopicFromDb);
          }
        } catch {
          console.warn('Tabela seta_forum_topics ainda não existe no Supabase.');
        }

        if (isMounted) {
          const prev = dataRef.current;
          const merged = {
            ...prev,
            professors,
            admins: admins.length > 0 ? admins : prev.admins,
            students,
            disciplines,
            grades,
            assignments,
            lessons,
            announcements: anErr ? prev.announcements : announcements,
            enrollmentDocsConfig: loadedDocsConfig || prev.enrollmentDocsConfig || {
              id: 'global-config',
              requiredYears: ['2027'],
              documents: DEFAULT_ENROLLMENT_DOCUMENTS,
            },
            studentDocuments: Object.keys(loadedStudentDocs).length > 0 ? loadedStudentDocs : (prev.studentDocuments || {}),
            internshipConfig: loadedInternshipConfig || prev.internshipConfig || {
              id: 'global-internship-config',
              defaultTargetHours: 100,
              studentTargets: {},
            },
            internships: loadedInternships !== null ? loadedInternships : (prev.internships || []),
            calendarEvents: loadedCalendarEvents !== null ? loadedCalendarEvents : (prev.calendarEvents || []),
            forumTopics: loadedForumTopics !== null ? loadedForumTopics : (prev.forumTopics || []),
          };
          dataRef.current = merged;
          setData(merged);
          setSyncStatus('synced');
          setLastSyncError(null);
        }
      } catch (err) {
        console.error('Falha de conexão com Supabase:', err);
        if (isMounted) {
          setSyncStatus('error');
          setLastSyncError(err.message);
        }
      }
    }

    loadFromSupabase();
    return () => {
      isMounted = false;
    };
  }, []);

  const currentUser = useMemo(() => {
    if (!session) return null;
    const pool =
      session.role === 'aluno'
        ? (data.students || [])
        : session.role === 'professor'
        ? (data.professors || [])
        : (data.admins || []);
    let user = pool.find((u) => u.id === session.userId);
    if (!user) {
      // Procura em todos os perfis para evitar nulo por divergência de permissão
      const allUsers = [...(data.admins || []), ...(data.professors || []), ...(data.students || [])];
      user = allUsers.find((u) => u.id === session.userId) || null;
    }
    return user;
  }, [session, data]);

  /** Aplica alteração local síncrona via dataRef para garantir leitura e sync imediatos mesmo sob React 19 StrictMode */
  const update = (fn) => {
    const next = structuredClone(dataRef.current);
    fn(next);
    dataRef.current = next;
    setData(next);
  };

  // Funções assíncronas para sincronização com Supabase
  const syncGradeToSupabase = async (discId, studentId, record) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_grades').upsert(
        {
          discipline_id: discId,
          student_id: studentId,
          scores: record.scores,
          recovery: record.recovery,
          absences: record.absences,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'discipline_id,student_id' }
      );
      if (error) {
        console.error('Erro ao salvar nota no Supabase:', error);
        setSyncStatus('error');
        setLastSyncError(error.message);
      } else {
        setSyncStatus('synced');
      }
    } catch (e) {
      console.warn('Erro ao salvar nota no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const syncDisciplineToSupabase = async (disc) => {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('Supabase não conectado. Disciplina salva apenas no cache local deste navegador.');
      return;
    }
    try {
      setSyncStatus('syncing');
      const basePayload = {
        id: disc.id,
        code: disc.code,
        name: disc.name,
        professor_id: disc.professorId,
        course: disc.course || 'Bacharel em Teologia',
        workload: disc.workload,
        schedule: disc.schedule,
        passing_grade: disc.passingGrade,
        max_absences: disc.maxAbsences,
        recovery_rule: disc.recoveryRule,
        grades_closed: disc.status === 'concluida' ? true : Boolean(disc.gradesClosed),
        evaluations: disc.evaluations,
      };

      // Tenta salvar com o campo status
      const { error } = await supabase.from('seta_disciplines').upsert({
        ...basePayload,
        status: disc.status || 'em_andamento',
      });

      if (error) {
        // Se a coluna status ainda não existir na tabela remota do Supabase, tenta sem a coluna
        if (error.message && error.message.toLowerCase().includes('status')) {
          console.warn('Coluna status não encontrada no Supabase. Salvando compatibilidade...');
          const { error: errFallback } = await supabase.from('seta_disciplines').upsert(basePayload);
          if (errFallback) {
            console.error('Erro ao salvar disciplina no Supabase:', errFallback);
            setSyncStatus('error');
            setLastSyncError(`Erro ao salvar matéria: ${errFallback.message}`);
            return;
          }
        } else {
          console.error('Erro ao salvar disciplina no Supabase:', error);
          setSyncStatus('error');
          setLastSyncError(`Erro ao salvar matéria: ${error.message}`);
          return;
        }
      }

      setSyncStatus('synced');
      setLastSyncError(null);
    } catch (e) {
      console.warn('Erro ao salvar disciplina no Supabase:', e);
      setSyncStatus('error');
      setLastSyncError(e.message);
    }
  };

  const syncUserToSupabase = async (user) => {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('Supabase não conectado. Usuário salvo apenas no cache local deste navegador.');
      return;
    }
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_users').upsert({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        title: user.title || null,
        enrollment: user.enrollment || null,
        course: user.course || 'Bacharel em Teologia',
        year: user.year || null,
        password: user.password || 'seta123',
      });

      if (error) {
        console.error('Erro ao salvar usuário no Supabase:', error);
        setSyncStatus('error');
        setLastSyncError(`Erro ao salvar usuário: ${error.message}`);
      } else {
        setSyncStatus('synced');
        setLastSyncError(null);
      }
    } catch (e) {
      console.warn('Erro ao salvar usuário no Supabase:', e);
      setSyncStatus('error');
      setLastSyncError(e.message);
    }
  };

  const deleteUserFromSupabase = async (userId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_users').delete().eq('id', userId);
      if (error) {
        console.error('Erro ao deletar usuário no Supabase:', error);
        setSyncStatus('error');
        setLastSyncError(error.message);
      } else {
        setSyncStatus('synced');
      }
    } catch (e) {
      console.warn('Erro ao deletar usuário no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const deleteDisciplineFromSupabase = async (discId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_disciplines').delete().eq('id', discId);
      if (error) {
        console.error('Erro ao deletar disciplina no Supabase:', error);
        setSyncStatus('error');
        setLastSyncError(error.message);
      } else {
        setSyncStatus('synced');
      }
    } catch (e) {
      console.warn('Erro ao deletar disciplina no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const syncAssignmentToSupabase = async (assignment) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_assignments').upsert({
        id: assignment.id,
        discipline_id: assignment.disciplineId,
        evaluation_id: assignment.evaluationId,
        title: assignment.title,
        description: assignment.description,
        due_date: assignment.dueDate,
        submission_type: assignment.submissionType || 'upload',
        destination_email: assignment.destinationEmail || null,
        custom_instructions: assignment.customInstructions || null,
        submissions: assignment.submissions || [],
      });
      if (error) {
        console.error('Erro ao salvar trabalho no Supabase:', error);
        setSyncStatus('error');
        setLastSyncError(`Erro ao salvar trabalho: ${error.message}`);
      } else {
        setSyncStatus('synced');
        setLastSyncError(null);
      }
    } catch (e) {
      console.warn('Erro ao salvar trabalho no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const syncLessonToSupabase = async (lesson) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_lessons').upsert({
        id: lesson.id,
        discipline_id: lesson.disciplineId,
        module: lesson.module,
        title: lesson.title,
        date: lesson.date,
        duration: lesson.duration,
        kind: lesson.kind,
        url: lesson.url,
        summary: lesson.summary,
        materials: lesson.materials,
      });
      if (error) {
        console.error('Erro ao salvar aula no Supabase:', error);
        setSyncStatus('error');
      } else {
        setSyncStatus('synced');
      }
    } catch (e) {
      console.warn('Erro ao salvar aula no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const deleteAssignmentFromSupabase = async (assignmentId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_assignments').delete().eq('id', assignmentId);
      if (error) {
        console.error('Erro ao deletar atividade no Supabase:', error);
        setSyncStatus('error');
      } else {
        setSyncStatus('synced');
      }
    } catch (e) {
      console.warn('Erro ao deletar atividade no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const deleteLessonFromSupabase = async (lessonId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_lessons').delete().eq('id', lessonId);
      if (error) {
        console.error('Erro ao deletar aula no Supabase:', error);
        setSyncStatus('error');
      } else {
        setSyncStatus('synced');
      }
    } catch (e) {
      console.warn('Erro ao deletar aula no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const syncAnnouncementToSupabase = async (ann) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_announcements').upsert({
        id: ann.id,
        date: ann.date,
        author: ann.author,
        title: ann.title,
        content: ann.content,
        important: Boolean(ann.important),
      });
      if (error) {
        console.error('Erro ao salvar comunicado no Supabase:', error);
        setSyncStatus('error');
        setLastSyncError(`Erro no quadro de avisos: ${error.message}`);
      } else {
        setSyncStatus('synced');
        setLastSyncError(null);
      }
    } catch (e) {
      console.warn('Erro ao salvar comunicado no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const deleteAnnouncementFromSupabase = async (annId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_announcements').delete().eq('id', annId);
      if (error) {
        console.error('Erro ao excluir comunicado no Supabase:', error);
        setSyncStatus('error');
      } else {
        setSyncStatus('synced');
      }
    } catch (e) {
      console.warn('Erro ao excluir comunicado no Supabase:', e);
      setSyncStatus('error');
    }
  };

  const syncEnrollmentConfigToSupabase = async (config) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_enrollment_docs_config').upsert(
        {
          id: 'global-config',
          required_years: config.requiredYears || ['2027'],
          documents: config.documents || [],
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) console.error('Erro ao sincronizar config de documentos com Supabase:', error);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha de rede ao sincronizar config de documentos:', e);
    }
  };

  const syncStudentDocToSupabase = async (docRecord) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_student_documents').upsert(
        {
          id: docRecord.id,
          student_id: docRecord.studentId,
          doc_type_id: docRecord.docTypeId,
          file_url: docRecord.fileUrl,
          file_name: docRecord.fileName,
          file_size: docRecord.fileSize,
          status: docRecord.status,
          notes: docRecord.notes || null,
          reviewed_at: docRecord.reviewedAt || null,
          reviewed_by: docRecord.reviewedBy || null,
          created_at: docRecord.createdAt || new Date().toISOString(),
        },
        { onConflict: 'student_id,doc_type_id' }
      );
      if (error) console.error('Erro ao sincronizar documento do aluno com Supabase:', error);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha de rede ao sincronizar documento do aluno:', e);
    }
  };

  const syncInternshipConfigToSupabase = async (config) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_internship_config').upsert(
        {
          id: 'global-internship-config',
          default_target_hours: Number(config.defaultTargetHours) || 100,
          student_targets: config.studentTargets || {},
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) console.warn('Aviso ao sincronizar config de estágio no Supabase:', error.message);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao sincronizar config de estágio:', e);
    }
  };

  const syncInternshipToSupabase = async (record) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase.from('seta_internships').upsert(
        {
          id: record.id,
          student_id: record.studentId,
          title: record.title,
          category: record.category || 'pregacao',
          location: record.location,
          supervisor: record.supervisor || null,
          date: record.date,
          real_duration_minutes: Number(record.realDurationMinutes) || 30,
          requested_hours: Number(record.requestedHours) || 0,
          approved_hours: record.approvedHours !== null && record.approvedHours !== undefined ? Number(record.approvedHours) : null,
          status: record.status || 'em_analise',
          file_url: record.fileUrl || null,
          file_name: record.fileName || null,
          file_size: record.fileSize || null,
          student_notes: record.studentNotes || null,
          review_notes: record.reviewNotes || null,
          created_by: record.createdBy || 'aluno',
          reviewed_by: record.reviewedBy || null,
          reviewed_at: record.reviewedAt || null,
          created_at: record.createdAt || new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) console.warn('Aviso ao sincronizar estágio no Supabase:', error.message);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao sincronizar estágio:', e);
    }
  };

  const deleteInternshipFromSupabase = async (internshipId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      await supabase.from('seta_internships').delete().eq('id', internshipId);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao remover estágio do Supabase:', e);
    }
  };

  const syncCalendarEventToSupabase = async (ev) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase
        .from('seta_calendar_events')
        .upsert(mapCalendarEventToDb(ev), { onConflict: 'id' });
      if (error) console.warn('Aviso ao sincronizar evento do calendário no Supabase:', error.message);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao sincronizar evento do calendário:', e);
    }
  };

  const deleteCalendarEventFromSupabase = async (eventId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      await supabase.from('seta_calendar_events').delete().eq('id', eventId);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao remover evento do calendário no Supabase:', e);
    }
  };

  const syncForumTopicToSupabase = async (topic) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      const { error } = await supabase
        .from('seta_forum_topics')
        .upsert(mapForumTopicToDb(topic), { onConflict: 'id' });
      if (error) console.warn('Aviso ao sincronizar tópico do fórum no Supabase:', error.message);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao sincronizar tópico do fórum:', e);
    }
  };

  const deleteForumTopicFromSupabase = async (topicId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      await supabase.from('seta_forum_topics').delete().eq('id', topicId);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao remover tópico do fórum no Supabase:', e);
    }
  };

  const deleteForumTopicsByDisciplineFromSupabase = async (discId) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      setSyncStatus('syncing');
      await supabase.from('seta_forum_topics').delete().eq('discipline_id', discId);
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Falha ao remover tópicos da disciplina no Supabase:', e);
    }
  };

  const uploadInternshipFile = async (studentId, file) => {
    if (!file) return { success: false, error: 'Nenhum arquivo fornecido.' };
    const MAX_SIZE = 15 * 1024 * 1024; // 15MB
    if (file.size > MAX_SIZE) {
      return { success: false, error: 'O arquivo excede o limite máximo permitido de 15MB.' };
    }
    const ALLOWED_EXTS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];
    const ALLOWED_MIMES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    const lowerName = (file.name || '').toLowerCase();
    const hasValidExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    const hasValidMime = ALLOWED_MIMES.includes((file.type || '').toLowerCase());
    if (!hasValidExt && !hasValidMime) {
      return {
        success: false,
        error: 'Formato inválido. Envie a folha de estágio em PDF ou imagem (PNG, JPG, JPEG ou WEBP).',
      };
    }

    const cleanFileName = (file.name || 'folha_estagio').replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `estagios/${studentId || 'geral'}/${Date.now()}_${cleanFileName}`;
    let fileUrl = '';

    if (isSupabaseConfigured && supabase) {
      try {
        const { error: uploadErr } = await supabase.storage
          .from('seta-trabalhos')
          .upload(filePath, file, {
            upsert: true,
            contentType: file.type || 'application/octet-stream',
          });
        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('seta-trabalhos').getPublicUrl(filePath);
          fileUrl = urlData.publicUrl;
        } else {
          fileUrl = URL.createObjectURL(file);
        }
      } catch {
        fileUrl = URL.createObjectURL(file);
      }
    } else {
      fileUrl = URL.createObjectURL(file);
    }

    return {
      success: true,
      fileUrl,
      fileName: file.name,
      fileSize: file.size,
    };
  };

  const isModeratorFor = (disciplines, disciplineId) => {
    if (!session || !currentUser || !disciplineId) return false;
    if (session.role === 'admin') return true;
    if (session.role === 'professor') {
      return (disciplines || []).some((disc) => disc.id === disciplineId && disc.professorId === currentUser.id);
    }
    return false;
  };

  const actions = {
    /** Login com validação real de e-mail e senha */
    login(email, password) {
      const cleanEmail = email.trim().toLowerCase();
      const cleanPass = password.trim();

      // 1. Procura na lista de administradores (admin@seta.com / setaadmin987)
      const admin = data.admins.find((u) => u.email.toLowerCase() === cleanEmail);
      if (admin && admin.password === cleanPass) {
        setSession({ role: 'admin', userId: admin.id });
        return true;
      }

      // 2. Procura na lista de professores reais
      const prof = data.professors.find((u) => u.email.toLowerCase() === cleanEmail);
      if (prof && prof.password === cleanPass) {
        setSession({ role: 'professor', userId: prof.id });
        return true;
      }

      // 3. Procura na lista de alunos reais
      const student = data.students.find((u) => u.email.toLowerCase() === cleanEmail);
      if (student && student.password === cleanPass) {
        setSession({ role: 'aluno', userId: student.id });
        return true;
      }

      return false;
    },

    logout() {
      setSession(null);
    },

    /** Cadastrar um novo usuário real (Aluno ou Professor) */
    addUser(user) {
      update((d) => {
        if (user.role === 'professor') {
          d.professors.push(user);
        } else if (user.role === 'aluno') {
          d.students.push(user);
          // Inicializa registro de notas em todas as disciplinas para o novo aluno
          d.disciplines.forEach((disc) => {
            if (!d.grades[disc.id]) d.grades[disc.id] = {};
            d.grades[disc.id][user.id] = { scores: {}, recovery: null, absences: 0 };
          });
        }
      });
      syncUserToSupabase(user);
    },

    /** Editar informações de um usuário existente (Professor ou Aluno) */
    updateUser(updatedUser) {
      let savedUser = null;
      update((d) => {
        if (updatedUser.role === 'professor') {
          const idx = d.professors.findIndex((p) => p.id === updatedUser.id);
          if (idx !== -1) {
            d.professors[idx] = { ...d.professors[idx], ...updatedUser };
            savedUser = { ...d.professors[idx] };
          }
        } else if (updatedUser.role === 'aluno') {
          const idx = d.students.findIndex((s) => s.id === updatedUser.id);
          if (idx !== -1) {
            d.students[idx] = { ...d.students[idx], ...updatedUser };
            savedUser = { ...d.students[idx] };
          }
        } else if (updatedUser.role === 'admin') {
          const idx = d.admins.findIndex((a) => a.id === updatedUser.id);
          if (idx !== -1) {
            d.admins[idx] = { ...d.admins[idx], ...updatedUser };
            savedUser = { ...d.admins[idx] };
          }
        }
      });
      if (savedUser) {
        syncUserToSupabase(savedUser);
      }
    },

    /** Excluir um usuário do seminário */
    deleteUser(userId, role) {
      update((d) => {
        if (role === 'professor') {
          d.professors = d.professors.filter((p) => p.id !== userId);
        } else if (role === 'aluno') {
          d.students = d.students.filter((s) => s.id !== userId);
          // Remove notas associadas
          Object.keys(d.grades).forEach((discId) => {
            delete d.grades[discId][userId];
          });
          // Remove submissões de trabalhos
          d.assignments.forEach((ass) => {
            ass.submissions = ass.submissions.filter((sub) => sub.studentId !== userId);
          });
        }
      });
      deleteUserFromSupabase(userId);
    },

    /** Cadastrar uma nova matéria do zero e vincular professor */
    addDiscipline(disc) {
      const fullDisc = {
        ...disc,
        status: disc.status || 'em_andamento',
      };
      update((d) => {
        d.disciplines.push(fullDisc);
        d.grades[disc.id] = {};
        d.students.forEach((s) => {
          d.grades[disc.id][s.id] = { scores: {}, recovery: null, absences: 0 };
        });
      });
      syncDisciplineToSupabase(fullDisc);
    },

    /** Atualizar dados de uma matéria existente */
    updateDiscipline(updatedDisc) {
      let savedDisc = null;
      update((d) => {
        const idx = d.disciplines.findIndex((x) => x.id === updatedDisc.id);
        if (idx !== -1) {
          d.disciplines[idx] = { ...d.disciplines[idx], ...updatedDisc };
          if (updatedDisc.status === 'concluida') {
            d.disciplines[idx].gradesClosed = true;
          } else if (updatedDisc.status === 'em_andamento') {
            d.disciplines[idx].gradesClosed = false;
          }
          savedDisc = { ...d.disciplines[idx] };
        }
      });
      if (savedDisc) {
        syncDisciplineToSupabase(savedDisc);
      }
    },

    /** Alterar rapidamente o status da disciplina (em_andamento, concluida, futura) */
    setDisciplineStatus(discId, newStatus) {
      let savedDisc = null;
      update((d) => {
        const disc = d.disciplines.find((x) => x.id === discId);
        if (!disc) return;
        disc.status = newStatus;
        if (newStatus === 'concluida') {
          disc.gradesClosed = true;
        } else if (newStatus === 'em_andamento') {
          disc.gradesClosed = false;
        }
        savedDisc = { ...disc };
      });
      if (savedDisc) {
        syncDisciplineToSupabase(savedDisc);
      }
    },

    /** Excluir uma matéria */
    deleteDiscipline(discId) {
      update((d) => {
        d.disciplines = d.disciplines.filter((x) => x.id !== discId);
        delete d.grades[discId];
        d.assignments = d.assignments.filter((a) => a.disciplineId !== discId);
        d.lessons = d.lessons.filter((l) => l.disciplineId !== discId);
        d.forumTopics = (d.forumTopics || []).filter((t) => t.disciplineId !== discId);
      });
      deleteDisciplineFromSupabase(discId);
      deleteForumTopicsByDisciplineFromSupabase(discId);
    },

    setScore(discId, studentId, evalId, value) {
      let updatedRecord = null;
      update((d) => {
        const r = d.grades[discId][studentId];
        if (value === null) delete r.scores[evalId];
        else r.scores[evalId] = value;
        updatedRecord = { ...r };
      });
      if (updatedRecord) syncGradeToSupabase(discId, studentId, updatedRecord);
    },

    setRecovery(discId, studentId, value) {
      let updatedRecord = null;
      update((d) => {
        d.grades[discId][studentId].recovery = value;
        updatedRecord = { ...d.grades[discId][studentId] };
      });
      if (updatedRecord) syncGradeToSupabase(discId, studentId, updatedRecord);
    },

    setAbsences(discId, studentId, value) {
      let updatedRecord = null;
      update((d) => {
        d.grades[discId][studentId].absences = value ?? 0;
        updatedRecord = { ...d.grades[discId][studentId] };
      });
      if (updatedRecord) syncGradeToSupabase(discId, studentId, updatedRecord);
    },

    saveDisciplineConfig(discId, cfg) {
      let updatedDisc = null;
      update((d) => {
        const disc = d.disciplines.find((x) => x.id === discId);
        Object.assign(disc, cfg);
        updatedDisc = { ...disc };
        const ids = new Set(cfg.evaluations.map((e) => e.id));
        Object.values(d.grades[discId] || {}).forEach((r) => {
          Object.keys(r.scores).forEach((k) => {
            if (!ids.has(k)) delete r.scores[k];
          });
        });
        d.assignments.forEach((a) => {
          if (a.disciplineId === discId && a.evaluationId && !ids.has(a.evaluationId)) a.evaluationId = null;
        });
      });
      if (updatedDisc) syncDisciplineToSupabase(updatedDisc);
    },

    setGradesClosed(discId, closed) {
      let updatedDisc = null;
      update((d) => {
        const disc = d.disciplines.find((x) => x.id === discId);
        disc.gradesClosed = closed;
        updatedDisc = { ...disc };
      });
      if (updatedDisc) syncDisciplineToSupabase(updatedDisc);
    },

    addAssignment(assignment) {
      update((d) => {
        d.assignments.unshift(assignment);
      });
      syncAssignmentToSupabase(assignment);
    },

    updateAssignment(updated) {
      let toSync = null;
      update((d) => {
        const idx = d.assignments.findIndex((x) => x.id === updated.id);
        if (idx !== -1) {
          d.assignments[idx] = { ...d.assignments[idx], ...updated };
          toSync = { ...d.assignments[idx] };
        }
      });
      if (toSync) syncAssignmentToSupabase(toSync);
    },

    deleteAssignment(assignmentId) {
      update((d) => {
        d.assignments = d.assignments.filter((x) => x.id !== assignmentId);
      });
      deleteAssignmentFromSupabase(assignmentId);
    },

    submitWork(assignmentId, submission) {
      let updatedAss = null;
      update((d) => {
        const a = d.assignments.find((x) => x.id === assignmentId);
        if (!a) return;
        a.submissions = (a.submissions || []).filter((s) => s.studentId !== submission.studentId);
        a.submissions.push({
          ...submission,
          submittedAt: submission.submittedAt || new Date().toISOString(),
          grade: null,
          feedback: null,
        });
        updatedAss = { ...a };
      });
      if (updatedAss) syncAssignmentToSupabase(updatedAss);
    },

    async uploadAssignmentFile(file, assignmentId, studentId) {
      if (!file) return { success: false, error: 'Nenhum arquivo fornecido' };

      const MAX_SIZE = 15 * 1024 * 1024; // 15MB
      if (file.size > MAX_SIZE) {
        return { success: false, error: 'O arquivo excede o limite máximo permitido de 15MB.' };
      }

      const formatBytes = (bytes) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${(bytes / Math.pow(k, i)).toFixed(1).replace('.', ',')} ${sizes[i]}`;
      };

      const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${assignmentId}/${studentId}_${Date.now()}_${cleanFileName}`;

      if (isSupabaseConfigured && supabase) {
        try {
          const { data: uploadData, error: uploadErr } = await supabase.storage
            .from('seta-trabalhos')
            .upload(filePath, file, {
              upsert: true,
              contentType: file.type || 'application/octet-stream',
            });

          if (uploadErr) {
            console.warn('Supabase Storage aviso (usando link de visualização local):', uploadErr);
            const localUrl = URL.createObjectURL(file);
            return {
              success: true,
              fileUrl: localUrl,
              fileName: file.name,
              fileSize: formatBytes(file.size),
              warning: 'Salvo localmente neste navegador.',
            };
          }

          const { data: urlData } = supabase.storage
            .from('seta-trabalhos')
            .getPublicUrl(filePath);

          return {
            success: true,
            fileUrl: urlData.publicUrl,
            fileName: file.name,
            fileSize: formatBytes(file.size),
          };
        } catch (err) {
          console.error('Erro no upload de arquivo:', err);
          const localUrl = URL.createObjectURL(file);
          return {
            success: true,
            fileUrl: localUrl,
            fileName: file.name,
            fileSize: formatBytes(file.size),
          };
        }
      }

      // Fallback local
      const localUrl = URL.createObjectURL(file);
      return {
        success: true,
        fileUrl: localUrl,
        fileName: file.name,
        fileSize: formatBytes(file.size),
      };
    },

    gradeSubmission(assignmentId, studentId, grade, feedback) {
      let updatedAss = null;
      let updatedRecord = null;
      let discId = null;

      update((d) => {
        const a = d.assignments.find((x) => x.id === assignmentId);
        discId = a.disciplineId;
        const s = a.submissions.find((x) => x.studentId === studentId);
        s.grade = grade;
        s.feedback = feedback;
        updatedAss = { ...a };

        if (a.evaluationId) {
          const r = d.grades[a.disciplineId]?.[studentId];
          if (r) {
            r.scores[a.evaluationId] = grade;
            updatedRecord = { ...r };
          }
        }
      });

      if (updatedAss) syncAssignmentToSupabase(updatedAss);
      if (updatedRecord && discId) syncGradeToSupabase(discId, studentId, updatedRecord);
    },

    addLesson(lesson) {
      update((d) => {
        d.lessons.push(lesson);
      });
      syncLessonToSupabase(lesson);
    },

    updateLesson(updated) {
      let toSync = null;
      update((d) => {
        const idx = d.lessons.findIndex((x) => x.id === updated.id);
        if (idx !== -1) {
          d.lessons[idx] = { ...d.lessons[idx], ...updated };
          toSync = { ...d.lessons[idx] };
        }
      });
      if (toSync) syncLessonToSupabase(toSync);
    },

    deleteLesson(lessonId) {
      update((d) => {
        d.lessons = d.lessons.filter((x) => x.id !== lessonId);
      });
      deleteLessonFromSupabase(lessonId);
    },

    addAnnouncement(ann) {
      update((d) => {
        d.announcements.unshift(ann);
      });
      syncAnnouncementToSupabase(ann);
    },

    updateAnnouncement(updated) {
      let toSync = null;
      update((d) => {
        const idx = d.announcements.findIndex((x) => x.id === updated.id);
        if (idx !== -1) {
          d.announcements[idx] = { ...d.announcements[idx], ...updated };
          toSync = { ...d.announcements[idx] };
        }
      });
      if (toSync) syncAnnouncementToSupabase(toSync);
    },

    deleteAnnouncement(annId) {
      update((d) => {
        d.announcements = d.announcements.filter((x) => x.id !== annId);
      });
      deleteAnnouncementFromSupabase(annId);
    },

    /** Atualizar configuração global de documentos de matrícula */
    updateEnrollmentDocsConfig(newConfig) {
      let cfgToSync = null;
      update((d) => {
        d.enrollmentDocsConfig = { ...(d.enrollmentDocsConfig || {}), ...newConfig };
        cfgToSync = { ...d.enrollmentDocsConfig };
      });
      if (cfgToSync) syncEnrollmentConfigToSupabase(cfgToSync);
    },

    /** Adicionar novo tipo de documento exigido */
    addEnrollmentDocType(docType) {
      let cfgToSync = null;
      update((d) => {
        if (!d.enrollmentDocsConfig) {
          d.enrollmentDocsConfig = { id: 'global-config', requiredYears: ['2027'], documents: [...DEFAULT_ENROLLMENT_DOCUMENTS] };
        }
        if (!d.enrollmentDocsConfig.documents) d.enrollmentDocsConfig.documents = [];
        d.enrollmentDocsConfig.documents.push(docType);
        cfgToSync = { ...d.enrollmentDocsConfig };
      });
      if (cfgToSync) syncEnrollmentConfigToSupabase(cfgToSync);
    },

    /** Editar tipo de documento exigido existente */
    updateEnrollmentDocType(updatedDoc) {
      let cfgToSync = null;
      update((d) => {
        if (!d.enrollmentDocsConfig?.documents) return;
        const idx = d.enrollmentDocsConfig.documents.findIndex((x) => x.id === updatedDoc.id);
        if (idx !== -1) {
          d.enrollmentDocsConfig.documents[idx] = { ...d.enrollmentDocsConfig.documents[idx], ...updatedDoc };
          cfgToSync = { ...d.enrollmentDocsConfig };
        }
      });
      if (cfgToSync) syncEnrollmentConfigToSupabase(cfgToSync);
    },

    /** Remover tipo de documento exigido */
    deleteEnrollmentDocType(docTypeId) {
      let cfgToSync = null;
      update((d) => {
        if (!d.enrollmentDocsConfig?.documents) return;
        d.enrollmentDocsConfig.documents = d.enrollmentDocsConfig.documents.filter((x) => x.id !== docTypeId);
        cfgToSync = { ...d.enrollmentDocsConfig };
      });
      if (cfgToSync) syncEnrollmentConfigToSupabase(cfgToSync);
    },

    /** Upload de documento pelo aluno */
    async uploadStudentEnrollmentDocument(studentId, docTypeId, file) {
      if (!file) return { success: false, error: 'Nenhum arquivo fornecido' };
      const MAX_SIZE = 15 * 1024 * 1024; // 15MB
      if (file.size > MAX_SIZE) {
        return { success: false, error: 'O arquivo excede o limite máximo permitido de 15MB.' };
      }

      let fileUrl = '';
      const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `documentos/${studentId}/${docTypeId}_${Date.now()}_${cleanFileName}`;

      if (isSupabaseConfigured && supabase) {
        try {
          const { data: uploadData, error: uploadErr } = await supabase.storage
            .from('seta-trabalhos')
            .upload(filePath, file, {
              upsert: true,
              contentType: file.type || 'application/octet-stream',
            });

          if (!uploadErr) {
            const { data: urlData } = supabase.storage.from('seta-trabalhos').getPublicUrl(filePath);
            fileUrl = urlData.publicUrl;
          } else {
            console.warn('Supabase storage aviso para documento, usando fallback local:', uploadErr);
            fileUrl = URL.createObjectURL(file);
          }
        } catch (e) {
          fileUrl = URL.createObjectURL(file);
        }
      } else {
        fileUrl = URL.createObjectURL(file);
      }

      const record = {
        id: `sdoc-${studentId}-${docTypeId}`,
        studentId,
        docTypeId,
        fileUrl,
        fileName: file.name,
        fileSize: file.size,
        status: 'em_analise',
        notes: null,
        reviewedAt: null,
        reviewedBy: null,
        createdAt: new Date().toISOString(),
      };

      update((d) => {
        if (!d.studentDocuments) d.studentDocuments = {};
        if (!d.studentDocuments[studentId]) d.studentDocuments[studentId] = {};
        d.studentDocuments[studentId][docTypeId] = record;
      });

      syncStudentDocToSupabase(record);
      return { success: true, record };
    },

    /** Avaliação/Revisão do documento pela Direção (Aprovar / Solicitar Reenvio) */
    reviewStudentEnrollmentDocument(studentId, docTypeId, status, notes) {
      let recordToSync = null;
      update((d) => {
        if (!d.studentDocuments) d.studentDocuments = {};
        if (!d.studentDocuments[studentId]) d.studentDocuments[studentId] = {};
        const curr = d.studentDocuments[studentId][docTypeId] || {
          id: `sdoc-${studentId}-${docTypeId}`,
          studentId,
          docTypeId,
          fileUrl: '',
          fileName: '',
          fileSize: 0,
          createdAt: new Date().toISOString(),
        };
        const updated = {
          ...curr,
          status,
          notes: notes || null,
          reviewedAt: new Date().toISOString(),
          reviewedBy: session?.name || 'Direção Geral',
        };
        d.studentDocuments[studentId][docTypeId] = updated;
        recordToSync = updated;
      });
      if (recordToSync) syncStudentDocToSupabase(recordToSync);
    },

    /* ============================================================================
     * MÓDULO DE HORAS DE ESTÁGIO SUPERVISIONADO (REGRA DO DOBRO DE HORAS: 2×)
     * ============================================================================ */

    /** Atualizar meta global padrão de horas de estágio */
    updateInternshipConfig(newConfig) {
      let cfgToSync = null;
      update((d) => {
        if (!d.internshipConfig) {
          d.internshipConfig = { id: 'global-internship-config', defaultTargetHours: 100, studentTargets: {} };
        }
        d.internshipConfig = { ...d.internshipConfig, ...newConfig };
        cfgToSync = { ...d.internshipConfig };
      });
      if (cfgToSync) syncInternshipConfigToSupabase(cfgToSync);
    },

    /** Definir ou remover meta individual de horas de estágio para um aluno */
    setStudentInternshipTarget(studentId, targetHours) {
      let cfgToSync = null;
      update((d) => {
        if (!d.internshipConfig) {
          d.internshipConfig = { id: 'global-internship-config', defaultTargetHours: 100, studentTargets: {} };
        }
        if (!d.internshipConfig.studentTargets) d.internshipConfig.studentTargets = {};
        if (targetHours === null || targetHours === '' || Number(targetHours) <= 0) {
          delete d.internshipConfig.studentTargets[studentId];
        } else {
          d.internshipConfig.studentTargets[studentId] = Number(targetHours);
        }
        cfgToSync = { ...d.internshipConfig };
      });
      if (cfgToSync) syncInternshipConfigToSupabase(cfgToSync);
    },

    /** Upload compartilhado da folha de estágio (PDF ou imagem, até 15MB) */
    uploadInternshipFile,

    /** Aluno registrar/solicitar nova atividade de estágio (entra como 'em_analise') */
    async submitStudentInternship(studentId, payload, file = null) {
      let fileUrl = '';
      let fileName = '';
      let fileSize = 0;

      if (file) {
        const uploadRes = await uploadInternshipFile(studentId, file);
        if (!uploadRes.success) {
          return { success: false, error: uploadRes.error };
        }
        fileUrl = uploadRes.fileUrl;
        fileName = uploadRes.fileName;
        fileSize = uploadRes.fileSize;
      }

      const realMinutes = Number(payload.realDurationMinutes) || 30;
      const countedHours = payload.requestedHours !== undefined
        ? Number(payload.requestedHours)
        : Math.round((realMinutes / 60) * 2 * 100) / 100;

      const record = {
        id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId,
        title: (payload.title || '').trim(),
        category: payload.category || 'pregacao',
        location: (payload.location || '').trim(),
        supervisor: (payload.supervisor || '').trim(),
        date: payload.date || new Date().toISOString().slice(0, 10),
        realDurationMinutes: realMinutes,
        requestedHours: countedHours,
        approvedHours: null,
        status: 'em_analise',
        fileUrl,
        fileName,
        fileSize,
        studentNotes: (payload.studentNotes || '').trim(),
        reviewNotes: '',
        createdBy: 'aluno',
        reviewedBy: null,
        reviewedAt: null,
        createdAt: new Date().toISOString(),
      };

      update((d) => {
        if (!Array.isArray(d.internships)) d.internships = [];
        d.internships.unshift(record);
      });

      syncInternshipToSupabase(record);
      return { success: true, record };
    },

    /** Direção lançar horas de estágio diretamente para um aluno (já entra como 'aprovado') */
    async addAdminInternship(payload, file = null) {
      let fileUrl = '';
      let fileName = '';
      let fileSize = 0;

      if (file) {
        const uploadRes = await uploadInternshipFile(payload.studentId || 'admin', file);
        if (!uploadRes.success) {
          return { success: false, error: uploadRes.error };
        }
        fileUrl = uploadRes.fileUrl;
        fileName = uploadRes.fileName;
        fileSize = uploadRes.fileSize;
      }

      const realMinutes = Number(payload.realDurationMinutes) || 30;
      const countedHours =
        payload.approvedHours !== undefined && payload.approvedHours !== null
          ? Number(payload.approvedHours)
          : Math.round((realMinutes / 60) * 2 * 100) / 100;

      const record = {
        id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId: payload.studentId,
        title: (payload.title || '').trim(),
        category: payload.category || 'pregacao',
        location: (payload.location || '').trim(),
        supervisor: (payload.supervisor || '').trim(),
        date: payload.date || new Date().toISOString().slice(0, 10),
        realDurationMinutes: realMinutes,
        requestedHours: countedHours,
        approvedHours: countedHours,
        status: 'aprovado',
        fileUrl,
        fileName,
        fileSize,
        studentNotes: (payload.studentNotes || '').trim(),
        reviewNotes: (payload.reviewNotes || 'Horas lançadas e homologadas pela Direção Geral (regra 2×).').trim(),
        createdBy: 'admin',
        reviewedBy: currentUser?.name || 'Direção Geral',
        reviewedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      update((d) => {
        if (!Array.isArray(d.internships)) d.internships = [];
        d.internships.unshift(record);
      });

      syncInternshipToSupabase(record);
      return { success: true, record };
    },

    /** Direção aprovar, ajustar horas, recusar ou editar um registro de estágio */
    async reviewInternship(internshipId, patch = {}, file = null) {
      let filePatch = {};
      if (file) {
        const existing = (dataRef.current.internships || []).find((i) => i.id === internshipId);
        const uploadRes = await uploadInternshipFile(existing?.studentId || patch.studentId || 'admin', file);
        if (!uploadRes.success) {
          return { success: false, error: uploadRes.error };
        }
        filePatch = {
          fileUrl: uploadRes.fileUrl,
          fileName: uploadRes.fileName,
          fileSize: uploadRes.fileSize,
        };
      }

      const cleanPatch = Object.fromEntries(
        Object.entries(patch || {}).filter(([, value]) => value !== undefined)
      );

      const currentList = Array.isArray(dataRef.current.internships) ? dataRef.current.internships : [];
      const curr = currentList.find((i) => i.id === internshipId);
      if (!curr) {
        return { success: true, record: null };
      }

      const nextStatus = cleanPatch.status ?? curr.status;
      let nextApprovedHours = curr.approvedHours ?? null;
      if (nextStatus === 'rejeitado') {
        nextApprovedHours = null;
      } else if (nextStatus === 'aprovado') {
        nextApprovedHours = Number(
          cleanPatch.approvedHours !== undefined && cleanPatch.approvedHours !== null
            ? cleanPatch.approvedHours
            : (curr.approvedHours ?? curr.requestedHours ?? 0)
        );
      } else if (cleanPatch.approvedHours !== undefined) {
        nextApprovedHours = cleanPatch.approvedHours !== null ? Number(cleanPatch.approvedHours) : null;
      }

      const updated = {
        ...curr,
        ...cleanPatch,
        ...filePatch,
        status: nextStatus,
        approvedHours: nextApprovedHours,
        reviewedBy: currentUser?.name || 'Direção Geral',
        reviewedAt: new Date().toISOString(),
      };

      update((d) => {
        if (!Array.isArray(d.internships)) d.internships = [];
        const idx = d.internships.findIndex((i) => i.id === internshipId);
        if (idx !== -1) d.internships[idx] = updated;
      });

      syncInternshipToSupabase(updated);
      return { success: true, record: updated };
    },

    /** Direção excluir um registro de estágio */
    deleteInternship(internshipId) {
      update((d) => {
        if (!Array.isArray(d.internships)) return;
        d.internships = d.internships.filter((i) => i.id !== internshipId);
      });
      deleteInternshipFromSupabase(internshipId);
    },

    /* ============================================================================
     * MÓDULO DO CALENDÁRIO SEMESTRAL
     * ============================================================================ */

    addCalendarEvent(event) {
      const record = {
        id: event.id || `cal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: (event.title || '').trim(),
        category: event.category || 'evento',
        date: event.date,
        endDate: event.endDate || '',
        time: (event.time || '').trim(),
        location: (event.location || '').trim(),
        description: (event.description || '').trim(),
        targetAudience: event.targetAudience || 'todos',
        createdBy: event.createdBy || currentUser?.name || 'Direção Geral',
        createdAt: event.createdAt || new Date().toISOString(),
      };
      update((d) => {
        if (!Array.isArray(d.calendarEvents)) d.calendarEvents = [];
        d.calendarEvents.push(record);
      });
      syncCalendarEventToSupabase(record);
      return record;
    },

    updateCalendarEvent(updated) {
      let toSync = null;
      update((d) => {
        if (!Array.isArray(d.calendarEvents)) d.calendarEvents = [];
        const idx = d.calendarEvents.findIndex((e) => e.id === updated.id);
        if (idx !== -1) {
          d.calendarEvents[idx] = { ...d.calendarEvents[idx], ...updated };
          toSync = { ...d.calendarEvents[idx] };
        }
      });
      if (toSync) syncCalendarEventToSupabase(toSync);
    },

    deleteCalendarEvent(eventId) {
      update((d) => {
        if (!Array.isArray(d.calendarEvents)) return;
        d.calendarEvents = d.calendarEvents.filter((e) => e.id !== eventId);
      });
      deleteCalendarEventFromSupabase(eventId);
    },

    /* ============================================================================
     * MÓDULO DO FÓRUM POR DISCIPLINA
     * ============================================================================ */

    canModerateDiscipline(disciplineId) {
      return isModeratorFor(dataRef.current.disciplines, disciplineId);
    },

    addForumTopic(disciplineId, { title, content }) {
      if (!currentUser || !session || !disciplineId) return null;
      const cleanTitle = (title || '').trim();
      const cleanContent = (content || '').trim();
      if (!cleanTitle || !cleanContent) return null;

      const now = new Date().toISOString();
      const topic = {
        id: `top-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        disciplineId,
        authorId: currentUser.id,
        authorName: currentUser.name || 'Usuário',
        authorRole: session.role,
        title: cleanTitle,
        content: cleanContent,
        pinned: false,
        replies: [],
        createdAt: now,
        updatedAt: now,
      };

      update((d) => {
        if (!Array.isArray(d.forumTopics)) d.forumTopics = [];
        d.forumTopics.unshift(topic);
      });
      syncForumTopicToSupabase(topic);
      return topic;
    },

    addForumReply(topicId, content) {
      if (!currentUser || !session || !topicId) return null;
      const cleanContent = (content || '').trim();
      if (!cleanContent) return null;

      const now = new Date().toISOString();
      const reply = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: currentUser.id,
        authorName: currentUser.name || 'Usuário',
        authorRole: session.role,
        content: cleanContent,
        createdAt: now,
      };

      let toSync = null;
      update((d) => {
        if (!Array.isArray(d.forumTopics)) d.forumTopics = [];
        const topic = d.forumTopics.find((t) => t.id === topicId);
        if (!topic) return;
        if (!Array.isArray(topic.replies)) topic.replies = [];
        topic.replies.push(reply);
        topic.updatedAt = now;
        toSync = { ...topic, replies: [...topic.replies] };
      });
      if (toSync) {
        syncForumTopicToSupabase(toSync);
        return reply;
      }
      return null;
    },

    togglePinForumTopic(topicId) {
      let toSync = null;
      update((d) => {
        if (!Array.isArray(d.forumTopics)) d.forumTopics = [];
        const topic = d.forumTopics.find((t) => t.id === topicId);
        if (!topic || !isModeratorFor(d.disciplines, topic.disciplineId)) return;
        topic.pinned = !topic.pinned;
        topic.updatedAt = new Date().toISOString();
        toSync = { ...topic };
      });
      if (toSync) syncForumTopicToSupabase(toSync);
    },

    deleteForumTopic(topicId) {
      let deleted = false;
      update((d) => {
        if (!Array.isArray(d.forumTopics)) return;
        const topic = d.forumTopics.find((t) => t.id === topicId);
        if (!topic) return;
        const canDelete = topic.authorId === currentUser?.id || isModeratorFor(d.disciplines, topic.disciplineId);
        if (!canDelete) return;
        d.forumTopics = d.forumTopics.filter((t) => t.id !== topicId);
        deleted = true;
      });
      if (deleted) deleteForumTopicFromSupabase(topicId);
    },

    deleteForumReply(topicId, replyId) {
      let toSync = null;
      update((d) => {
        if (!Array.isArray(d.forumTopics)) return;
        const topic = d.forumTopics.find((t) => t.id === topicId);
        if (!topic || !Array.isArray(topic.replies)) return;
        const reply = topic.replies.find((r) => r.id === replyId);
        if (!reply) return;
        const canDelete = reply.authorId === currentUser?.id || isModeratorFor(d.disciplines, topic.disciplineId);
        if (!canDelete) return;
        topic.replies = topic.replies.filter((r) => r.id !== replyId);
        topic.updatedAt = new Date().toISOString();
        toSync = { ...topic, replies: [...topic.replies] };
      });
      if (toSync) syncForumTopicToSupabase(toSync);
    },

    saveSupabaseCredentials,
  };

  return (
    <Ctx.Provider
      value={{
        data,
        session,
        currentUser,
        isSupabaseConfigured,
        syncStatus,
        lastSyncError,
        credentialsSource,
        ...actions,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useStore = () => useContext(Ctx);
