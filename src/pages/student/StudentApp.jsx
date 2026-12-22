import React, { useState, useRef } from 'react';
import { 
  Award, 
  BookOpen,
  FileText, 
  Video, 
  Bell, 
  Printer, 
  Upload, 
  Clock, 
  Calendar, 
  CalendarDays,
  ChevronRight,
  MessageSquare, 
  Mail,
  ExternalLink,
  AlertCircle,
  FileCheck,
  X
} from 'lucide-react';
import { Layout } from '../../components/Layout';
import { useStore } from '../../lib/store';
import { StudentDocumentsView } from './StudentDocumentsView';
import { StudentInternshipView } from './StudentInternshipView';
import { StudentDisciplineRoom } from './StudentDisciplineRoom';
import { CalendarView } from '../../components/CalendarView';
import { computeResult, isNum, pointsTotal } from '../../lib/grades';
import { firstName, fmtDate, fmtGrade, personName } from '../../lib/format';
import { 
  Badge, 
  Button, 
  Card, 
  EmptyState, 
  Field, 
  Input, 
  Modal, 
  PageHeader, 
  StatusBadge, 
  cn
} from '../../components/ui';

export function StudentApp() {
  const { data, currentUser, submitWork, uploadAssignmentFile } = useStore();
  const [page, setPage] = useState('materias');
  const [selectedDiscId, setSelectedDiscId] = useState(null);
  const [uploadingAssignment, setUploadingAssignment] = useState(null);

  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F5] dark:bg-[#131417] p-6 text-center">
        <div className="space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#B48636] border-t-transparent mx-auto dark:border-[#E0A94E]" />
          <p className="text-sm font-medium text-[#6E6A63] dark:text-[#9E9C96]">Carregando ambiente do aluno...</p>
        </div>
      </div>
    );
  }

  const student = currentUser;

  // Disciplinas e pontuações do aluno
  const studentRows = (data.disciplines || []).map(d => {
    const prof = (data.professors || []).find(p => p.id === d.professorId);
    const rec = (data.grades?.[d?.id] && data.grades[d.id][student?.id]) || { scores: {}, recovery: null, absences: 0 };
    const res = computeResult(d, rec);
    return { discipline: d, professor: prof, rec, res };
  });

  // Trabalhos do aluno
  const assignments = (data.assignments || []).map(a => {
    const disc = (data.disciplines || []).find(d => d.id === a.disciplineId);
    const prof = (data.professors || []).find(p => p.id === disc?.professorId);
    const sub = (a.submissions || []).find(s => s.studentId === student?.id);
    const evalItem = disc?.evaluations?.find(e => e.id === a.evaluationId);
    return { ...a, discipline: disc, professor: prof, submission: sub || null, evalItem };
  });

  // Verificação de obrigatoriedade de envio de documentos de matrícula por ano letivo
  const docsConfig = data.enrollmentDocsConfig || { requiredYears: ['2027'], documents: [] };
  const studentYear = String(student?.year || '2027');
  const isRequiredYear = (docsConfig.requiredYears || []).some(yr => studentYear.includes(yr)) || (docsConfig.requiredYears || []).includes('todas');

  const studentDocs = (data.studentDocuments && student?.id && data.studentDocuments[student.id]) || {};
  const requiredDocs = (docsConfig.documents || []).filter(d => d.required);
  const pendingDocsCount = requiredDocs.filter(d => !studentDocs[d.id] || studentDocs[d.id].status === 'rejeitado').length;

  const nav = [
    { id: 'materias', label: 'Minhas Matérias', icon: BookOpen },
    { id: 'boletim', label: 'Boletim Oficial', icon: Award },
    { id: 'calendario', label: 'Calendário Semestral', icon: CalendarDays },
    { id: 'estagio', label: 'Horas de Estágio', icon: Clock },
    { id: 'avisos', label: 'Mural de Avisos', icon: Bell },
  ];

  if (isRequiredYear) {
    nav.push({
      id: 'documentos',
      label: 'Documentos de Matrícula',
      icon: FileCheck,
      count: pendingDocsCount > 0 ? pendingDocsCount : undefined,
    });
  }

  const handleNavigate = (nextPage) => {
    setPage(nextPage);
    if (nextPage === 'materias') {
      setSelectedDiscId(null);
    }
    window.scrollTo({ top: 0 });
  };

  const activeRoomRow = selectedDiscId ? studentRows.find((r) => r.discipline.id === selectedDiscId) : null;

  return (
    <Layout nav={nav} page={page} onNavigate={handleNavigate} roleLabel="Aluno">
      {page === 'materias' && (
        activeRoomRow ? (
          <StudentDisciplineRoom
            discipline={activeRoomRow.discipline}
            professor={activeRoomRow.professor}
            rec={activeRoomRow.rec}
            res={activeRoomRow.res}
            assignments={assignments.filter((a) => a.disciplineId === activeRoomRow.discipline.id)}
            lessons={(data.lessons || []).filter((l) => l.disciplineId === activeRoomRow.discipline.id)}
            onBack={() => setSelectedDiscId(null)}
            onOpenSubmit={(a) => setUploadingAssignment(a)}
          />
        ) : (
          <StudentDisciplinesGrid
            student={student}
            period={data.institution.period}
            rows={studentRows}
            assignments={assignments}
            lessons={data.lessons || []}
            forumTopics={data.forumTopics || []}
            onOpenRoom={(discId) => {
              setSelectedDiscId(discId);
              window.scrollTo({ top: 0 });
            }}
          />
        )
      )}

      {page === 'boletim' && (
        <StudentReportCard 
          student={student} 
          rows={studentRows} 
          period={data.institution.period} 
        />
      )}

      {page === 'calendario' && (
        <>
          <PageHeader
            title="Calendário Semestral"
            subtitle="Eventos institucionais, datas de entrega de trabalhos e programação de aulas do seminário."
          />
          <CalendarView role="aluno" />
        </>
      )}

      {page === 'documentos' && isRequiredYear && (
        <StudentDocumentsView student={student} />
      )}

      {page === 'estagio' && (
        <StudentInternshipView student={student} />
      )}

      {page === 'avisos' && (
        <StudentAnnouncements 
          announcements={data.announcements} 
        />
      )}

      {uploadingAssignment && (
        <SubmitWorkModal
          assignment={uploadingAssignment}
          student={student}
          professor={uploadingAssignment.professor}
          onClose={() => setUploadingAssignment(null)}
          onUploadFile={uploadAssignmentFile}
          onSubmit={(submission) => {
            submitWork(uploadingAssignment.id, submission);
            setUploadingAssignment(null);
          }}
        />
      )}
    </Layout>
  );
}

function StudentDisciplinesGrid({
  student,
  period,
  rows,
  assignments,
  lessons,
  forumTopics,
  onOpenRoom,
}) {
  const [statusFilter, setStatusFilter] = useState('em_andamento');

  const getDiscStatus = (d) => d.status || (d.gradesClosed ? 'concluida' : 'em_andamento');
  const activeCount = rows.filter((r) => getDiscStatus(r.discipline) === 'em_andamento').length;
  const concludedCount = rows.filter((r) => getDiscStatus(r.discipline) === 'concluida').length;
  const futureCount = rows.filter((r) => getDiscStatus(r.discipline) === 'futura').length;

  const filteredRows =
    statusFilter === 'todas'
      ? rows
      : rows.filter((r) => getDiscStatus(r.discipline) === statusFilter);

  return (
    <div className="space-y-6">
      {/* Saudação e identificação acadêmica */}
      <div className="flex flex-col justify-between gap-4 border-b border-black/[0.06] pb-5 sm:flex-row sm:items-end dark:border-white/[0.08]">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
              {student.course || 'Bacharel em Teologia'} · Matrícula {student.enrollment}
            </span>
            <span className="text-stone-300 dark:text-stone-700">•</span>
            <span className="text-[11px] font-medium text-[#B48636] dark:text-[#E0A94E]">
              Período {period}
            </span>
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1D1B18] dark:text-[#EDEDE8]">
            Olá, {firstName(student.name)}
          </h1>
          <p className="mt-1 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            Seminário Teológico Aliança · Acesse cada matéria para ver notas, trabalhos, aulas, links e fórum
          </p>
        </div>
      </div>

      {/* Filtros de situação das matérias */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">Minhas Matérias</h2>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            Selecione uma disciplina para abrir a sala completa da matéria.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-black/[0.04] bg-stone-100/90 p-1 text-xs sm:flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-white/[0.06] dark:bg-white/[0.05]">
          {[
            { id: 'em_andamento', label: 'Em Andamento', count: activeCount },
            { id: 'concluida', label: 'Concluídas', count: concludedCount },
            { id: 'futura', label: 'Futuras', count: futureCount },
            { id: 'todas', label: 'Todas', count: rows.length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                'cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition',
                statusFilter === tab.id
                  ? 'bg-white text-[#1D1B18] shadow-xs dark:bg-[#22242B] dark:text-[#EDEDE8]'
                  : 'text-[#6E6A63] hover:text-[#1D1B18] dark:text-[#9E9C96] dark:hover:text-[#EDEDE8]'
              )}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </div>

      {/* Grade de cartões das disciplinas */}
      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="Nenhuma disciplina cadastrada"
            text="As matérias do semestre aparecerão aqui assim que forem cadastradas pela Direção."
          />
        </Card>
      ) : filteredRows.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title={`Nenhuma matéria ${
              statusFilter === 'concluida' ? 'concluída' : statusFilter === 'futura' ? 'futura' : 'em andamento'
            }`}
            text="Alterne os filtros acima para visualizar as outras matérias do seu curso."
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredRows.map(({ discipline, professor, res }) => {
            const discStatus = getDiscStatus(discipline);
            const maxPossible = pointsTotal(discipline.evaluations) || 10.0;
            const discAssignments = assignments.filter((a) => a.disciplineId === discipline.id);
            const pendingCount = discAssignments.filter((a) => !a.submission).length;
            const lessonsCount = lessons.filter((l) => l.disciplineId === discipline.id).length;
            const forumCount = forumTopics.filter((t) => t.disciplineId === discipline.id).length;

            return (
              <Card
                key={discipline.id}
                onClick={() => onOpenRoom(discipline.id)}
                className="group flex cursor-pointer flex-col justify-between p-5 transition-all hover:border-[#B48636]/40 hover:shadow-md dark:hover:border-[#E0A94E]/40"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#B48636] dark:text-[#E0A94E]">
                          {discipline.code}
                        </span>
                        {discStatus === 'concluida' ? (
                          <Badge tone="green">Concluída</Badge>
                        ) : discStatus === 'futura' ? (
                          <Badge tone="neutral">Futura</Badge>
                        ) : (
                          <Badge tone="brand">Em Andamento</Badge>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold text-[#1D1B18] group-hover:text-[#9B7028] dark:text-[#EDEDE8] dark:group-hover:text-[#E0A94E]">
                        {discipline.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                        Docente: {personName(professor)}
                        {discipline.schedule ? ` · ${discipline.schedule}` : ''}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="block text-[11px] text-[#6E6A63] dark:text-[#9E9C96]">Pontuação</span>
                      <span className="text-xl font-bold tabular-nums text-[#1D1B18] dark:text-[#EDEDE8]">
                        {fmtGrade(res.final ?? res.sum ?? res.total)}
                        <span className="text-xs font-normal text-[#6E6A63] dark:text-[#9E9C96]">
                          {' '}
                          / {maxPossible.toFixed(1).replace('.', ',')}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Resumo rápido de atividades da sala */}
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={res.status} result={res} />
                    {pendingCount > 0 && (
                      <Badge tone="amber">
                        <FileText className="h-3 w-3" />
                        {pendingCount} {pendingCount === 1 ? 'trabalho pendente' : 'trabalhos pendentes'}
                      </Badge>
                    )}
                    <Badge tone="neutral">
                      <Video className="h-3 w-3" />
                      {lessonsCount} {lessonsCount === 1 ? 'aula/link' : 'aulas/links'}
                    </Badge>
                    <Badge tone="neutral">
                      <MessageSquare className="h-3 w-3" />
                      {forumCount} {forumCount === 1 ? 'tópico' : 'tópicos'}
                    </Badge>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-black/[0.05] pt-3.5 dark:border-white/[0.06]">
                  <span className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                    Carga: {discipline.workload || 60}h · Corte: {Number(discipline.passingGrade ?? 7.0).toFixed(1).replace('.', ',')} pts
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B48636] group-hover:translate-x-0.5 transition-transform dark:text-[#E0A94E]">
                    Abrir matéria <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StudentReportCard({ student, rows, period }) {
  // Inicialmente, seleciona disciplinas em andamento e concluídas (exceto futuras)
  const [selectedDiscIds, setSelectedDiscIds] = useState(() => 
    rows.filter(r => r.discipline.status !== 'futura').map(r => r.discipline.id)
  );

  const activeRows = rows.filter(r => selectedDiscIds.includes(r.discipline.id));
  const finals = activeRows.map(r => r.res.final ?? r.res.sum ?? r.res.total).filter(isNum);
  const overallAvg = finals.length ? (finals.reduce((a, b) => a + Number(b), 0) / finals.length).toFixed(1).replace('.', ',') : '—';
  const inRecovery = activeRows.filter(r => r.res.needsRecovery).length;

  const toggleDiscipline = (id) => {
    setSelectedDiscIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedDiscIds(rows.map(r => r.discipline.id));
  const selectConcluded = () => setSelectedDiscIds(rows.filter(r => (r.discipline.status || (r.discipline.gradesClosed ? 'concluida' : 'em_andamento')) === 'concluida').map(r => r.discipline.id));
  const selectActive = () => setSelectedDiscIds(rows.filter(r => (r.discipline.status || (r.discipline.gradesClosed ? 'concluida' : 'em_andamento')) === 'em_andamento').map(r => r.discipline.id));

  return (
    <>
      {/* Saudação e Identificação Acadêmica do Aluno */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="text-[11px] font-mono tracking-wider uppercase text-[#6E6A63] dark:text-[#9E9C96]">
              {student.course} · Matrícula {student.enrollment}
            </span>
            <span className="text-stone-300 dark:text-stone-700">•</span>
            <span className="text-[11px] font-medium text-[#B48636] dark:text-[#E0A94E]">
              Período {period}
            </span>
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1D1B18] dark:text-[#EDEDE8]">
            Boletim de {student.name}
          </h1>
          <p className="mt-1 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            Seminário Teológico Aliança · Rendimento Acadêmico Oficial
          </p>
        </div>

        <div className="no-print flex items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" strokeWidth={1.5} /> Imprimir Boletim
          </Button>
        </div>
      </div>

      {/* Seletor de Matérias para o Boletim (Oculto na Impressão) */}
      <Card className="no-print mb-6 p-4 border border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/[0.04] dark:border-white/[0.06]">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#B48636] dark:text-[#E0A94E]">
              Personalização de Matérias no Boletim
            </h4>
            <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96] mt-0.5">
              Escolha quais matérias devem constar no boletim e na impressão oficial ({activeRows.length} de {rows.length} selecionadas):
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={selectAll}
              className="px-2.5 py-1 rounded-lg bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-amber-500 hover:text-stone-950 transition font-medium cursor-pointer"
            >
              Todas ({rows.length})
            </button>
            <button
              type="button"
              onClick={selectConcluded}
              className="px-2.5 py-1 rounded-lg bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-amber-500 hover:text-stone-950 transition font-medium cursor-pointer"
            >
              Concluídas
            </button>
            <button
              type="button"
              onClick={selectActive}
              className="px-2.5 py-1 rounded-lg bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-amber-500 hover:text-stone-950 transition font-medium cursor-pointer"
            >
              Em Andamento
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {rows.map(({ discipline }) => {
            const isSelected = selectedDiscIds.includes(discipline.id);
            const st = discipline.status || (discipline.gradesClosed ? 'concluida' : 'em_andamento');
            const stBadge = st === 'concluida' ? '🟢' : st === 'futura' ? '⚪' : '🟡';
            return (
              <button
                key={discipline.id}
                type="button"
                onClick={() => toggleDiscipline(discipline.id)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer',
                  isSelected
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-900 dark:text-amber-200 font-semibold'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 text-stone-400 opacity-60 hover:opacity-100'
                )}
              >
                <span>{isSelected ? '✓' : '○'}</span>
                <span>{stBadge}</span>
                <span className="font-mono whitespace-nowrap font-medium text-[#B48636] dark:text-[#E0A94E]">{discipline.code}</span>
                <span>· {discipline.name}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
        <Card className="p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">Pontuação Média Acumulada</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">{overallAvg} <span className="text-sm font-normal text-stone-400">/ 10,0</span></p>
          <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">Média das matérias selecionadas</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">Disciplinas no Boletim</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900 dark:text-stone-50">{activeRows.length}</p>
          <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">De {rows.length} matriculadas</p>
        </Card>
        <Card className="p-5 col-span-2 sm:col-span-1">
          <p className="text-xs text-stone-500 dark:text-stone-400">Em Recuperação</p>
          <p className={`mt-2 text-2xl font-semibold tabular-nums ${inRecovery ? 'text-amber-600 dark:text-amber-400' : 'text-stone-900 dark:text-stone-50'}`}>
            {inRecovery}
          </p>
          <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">
            {inRecovery ? 'Soma < 7,0 nas selecionadas' : 'Todas as somas &ge; 7,0 pts'}
          </p>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">Disciplinas do Boletim</h3>
          <span className="text-xs text-stone-400">Nota mínima para aprovação direta: 7,0 pontos somados</span>
        </div>

        {activeRows.length === 0 ? (
          <Card>
            <EmptyState icon={Award} title="Nenhuma disciplina selecionada" text="Marque uma ou mais disciplinas no quadro acima para visualizá-las no boletim." />
          </Card>
        ) : (
          <div className="space-y-3">
            {activeRows.map(({ discipline, professor, rec, res }) => {
              const maxPossible = pointsTotal(discipline.evaluations);
              return (
                <Card key={discipline.id} className="p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-black/[0.04] dark:border-white/[0.06] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#B48636] dark:text-[#E0A94E] font-mono whitespace-nowrap">{discipline.code}</span>
                        <h4 className="text-base font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">{discipline.name}</h4>
                      </div>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                        Docente: {personName(professor)} · {discipline.schedule} · Carga: {discipline.workload}h
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-xs text-stone-400 block">Pontos Somados</span>
                        <span className="text-xl font-bold tabular-nums text-stone-900 dark:text-stone-50">
                          {fmtGrade(res.final ?? res.sum ?? res.total)} <span className="text-xs font-normal text-stone-400">/ {maxPossible.toFixed(1).replace('.', ',')}</span>
                        </span>
                      </div>

                      <div>
                        <StatusBadge status={res.status} result={res} />
                      </div>
                    </div>
                  </div>

                  {/* Detalhamento das Avaliações */}
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    {discipline.evaluations.map(ev => {
                      const score = rec.scores[ev.id];
                      return (
                        <div key={ev.id} className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-100 dark:border-stone-800">
                          <span className="text-stone-400 block truncate" title={ev.name}>{ev.name}</span>
                          <span className="text-sm font-semibold tabular-nums text-stone-800 dark:text-stone-100 mt-0.5 block">
                            {score !== undefined && score !== null ? fmtGrade(score) : '—'} 
                            <span className="text-[11px] font-normal text-stone-400"> / {Number(ev.maxPoints).toFixed(1).replace('.', ',')}</span>
                          </span>
                        </div>
                      );
                    })}

                    {isNum(rec.recovery) && (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
                        <span className="text-amber-700 dark:text-amber-300 block truncate font-medium">Recuperação</span>
                        <span className="text-sm font-bold tabular-nums text-amber-900 dark:text-amber-100 mt-0.5 block">
                          {fmtGrade(rec.recovery)} <span className="text-[11px] font-normal text-amber-600 dark:text-amber-400"> / 10,0</span>
                        </span>
                      </div>
                    )}

                    <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-100 dark:border-stone-800">
                      <span className="text-stone-400 block">Faltas Registradas</span>
                      <span className="text-sm font-semibold tabular-nums text-stone-800 dark:text-stone-100 mt-0.5 block">
                        {rec.absences} <span className="text-[11px] font-normal text-stone-400">/ máx {discipline.maxAbsences}</span>
                      </span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function SubmitWorkModal({ assignment, student, professor, onClose, onSubmit, onUploadFile }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [note, setNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef(null);

  const subType = assignment.submissionType || 'upload';
  const destinationEmail = assignment.destinationEmail || professor?.email || 'direcao@seta.com';

  const handleFileChange = (e) => {
    setErrorMessage('');
    const file = e.target.files?.[0];
    if (!file) return;

    // Validação de tamanho (máximo 15MB)
    const MAX_MB = 15;
    if (file.size > MAX_MB * 1024 * 1024) {
      setErrorMessage(`O arquivo selecionado (${(file.size / (1024 * 1024)).toFixed(1)} MB) excede o limite máximo permitido de ${MAX_MB} MB.`);
      return;
    }

    // Validação de formato (PDF, DOC, DOCX, TXT)
    const validExtensions = ['.pdf', '.doc', '.docx', '.txt'];
    const hasValidExt = validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
    if (!hasValidExt) {
      setErrorMessage('Formato não suportado. Por favor envie arquivos em formato PDF ou Word (.docx / .doc).');
      return;
    }

    setSelectedFile(file);
  };

  const handleConfirmSubmit = async () => {
    setErrorMessage('');
    setUploading(true);

    try {
      if (subType === 'upload') {
        if (!selectedFile) {
          setErrorMessage('Por favor selecione o arquivo para enviar.');
          setUploading(false);
          return;
        }

        // Upload real para o Supabase Storage
        const res = await onUploadFile(selectedFile, assignment.id, student.id);
        if (!res.success) {
          setErrorMessage(res.error || 'Erro ao realizar upload do arquivo.');
          setUploading(false);
          return;
        }

        onSubmit({
          studentId: student.id,
          fileName: res.fileName,
          fileSize: res.fileSize,
          fileUrl: res.fileUrl,
          submissionType: 'upload',
          studentNote: note.trim() || null,
          submittedAt: new Date().toISOString(),
        });
      } else if (subType === 'email') {
        onSubmit({
          studentId: student.id,
          fileName: 'Trabalho enviado por e-mail',
          fileSize: null,
          fileUrl: null,
          submissionType: 'email',
          studentNote: note.trim() || null,
          submittedAt: new Date().toISOString(),
        });
      } else if (subType === 'custom') {
        onSubmit({
          studentId: student.id,
          fileName: 'Trabalho entregue conforme instruções',
          fileSize: null,
          fileUrl: null,
          submissionType: 'custom',
          studentNote: note.trim() || null,
          submittedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      console.error('Falha ao enviar:', err);
      setErrorMessage('Ocorreu uma falha ao registrar o envio. Tente novamente.');
      setUploading(false);
    }
  };

  const mailtoSubject = encodeURIComponent(`[SETA] Trabalho: ${assignment.title} - ${student.name}`);
  const mailtoBody = encodeURIComponent(
    `Prezado(a) Professor(a),\n\nEstou enviando em anexo meu trabalho referente à atividade "${assignment.title}".\n\nDisciplina: ${assignment.discipline?.name}\nAluno: ${student.name}\nMatrícula: ${student.enrollment}\nCurso: Bacharel em Teologia\n\nAtenciosamente,\n${student.name}`
  );
  const mailtoHref = `mailto:${destinationEmail}?subject=${mailtoSubject}&body=${mailtoBody}`;

  return (
    <Modal
      open
      onClose={onClose}
      title="Entrega de Atividade Acadêmica"
      description={`${assignment.discipline?.name} · ${assignment.title}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={uploading}>
            Cancelar
          </Button>
          <Button 
            disabled={uploading || (subType === 'upload' && !selectedFile)} 
            onClick={handleConfirmSubmit}
          >
            {uploading ? 'Enviando...' : 'Confirmar Entrega'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Aviso de Prazo */}
        <div className="text-xs text-stone-500 space-y-1 bg-stone-50 dark:bg-stone-800/40 p-3 rounded-xl border border-stone-200 dark:border-stone-800">
          <p>Prazo final: <strong className="text-stone-800 dark:text-stone-100">{fmtDate(assignment.dueDate)}</strong></p>
          <p>Modalidade exigida pelo docente: <strong>{subType === 'upload' ? 'Upload direto de arquivo' : subType === 'email' ? 'Envio por e-mail' : 'Instruções personalizadas'}</strong></p>
        </div>

        {errorMessage && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* MODALIDADE 1: UPLOAD DE ARQUIVO */}
        {subType === 'upload' && (
          <div className="space-y-3">
            <input
              type="file"
              ref={fileInputRef}
              accept=".pdf,.doc,.docx,.txt"
              onChange={handleFileChange}
              className="hidden"
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition ${
                selectedFile 
                  ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-900/20' 
                  : 'border-stone-300 dark:border-stone-700 hover:border-brand-400 dark:hover:border-brand-600'
              }`}
            >
              {selectedFile ? (
                <div className="flex items-center justify-between gap-3 text-left">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileCheck className="h-8 w-8 text-brand-600 dark:text-brand-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-800 dark:text-stone-100 truncate">{selectedFile.name}</p>
                      <p className="text-xs text-stone-400">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Arquivo pronto para envio
                      </p>
                    </div>
                  </div>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                    }}
                    title="Remover e escolher outro arquivo"
                  >
                    <X className="h-4 w-4 text-stone-400" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 py-2">
                  <Upload className="h-8 w-8 mx-auto text-brand-600 dark:text-brand-400" />
                  <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                    Clique aqui para selecionar seu arquivo
                  </p>
                  <p className="text-xs text-stone-400">
                    Formatos aceitos: PDF ou Word (.docx / .doc) até 15 MB
                  </p>
                </div>
              )}
            </div>

            <Field label="Observação para o professor (opcional)">
              <Input
                placeholder="Ex.: Trabalho individual conforme as orientações de exegese."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
          </div>
        )}

        {/* MODALIDADE 2: ENVIO POR E-MAIL */}
        {subType === 'email' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-brand-50/70 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900/50 space-y-2 text-xs">
              <strong className="block font-semibold text-brand-900 dark:text-brand-200 text-sm">
                Envie o trabalho para o e-mail:
              </strong>
              <div className="font-mono text-base font-bold text-brand-700 dark:text-brand-300 bg-white dark:bg-stone-900 px-3 py-2 rounded-lg border border-brand-200 dark:border-brand-800 select-all">
                {destinationEmail}
              </div>
              <p className="text-stone-600 dark:text-stone-400">
                Você pode clicar no botão abaixo para abrir seu e-mail com o assunto e corpo da mensagem já formatados com seus dados acadêmicos:
              </p>
              
              <div className="pt-1">
                <a
                  href={mailtoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold transition"
                >
                  <Mail className="h-4 w-4" /> Abrir no meu aplicativo de e-mail <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <Field label="Confirmação de envio (opcional)" hint="Adicione uma anotação de quando e por qual e-mail você enviou.">
              <Input
                placeholder="Ex.: Enviado pelo meu e-mail pessoal aluno@gmail.com hoje às 14h."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>

            <p className="text-[11px] text-stone-400 dark:text-stone-500">
              * Ao clicar em "Confirmar Entrega", a plataforma registrará para o docente a data e hora do seu aviso.
            </p>
          </div>
        )}

        {/* MODALIDADE 3: PERSONALIZADO */}
        {subType === 'custom' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-2 text-xs">
              <strong className="block font-semibold text-stone-900 dark:text-stone-100 text-sm">
                Instruções fornecidas pelo Professor:
              </strong>
              <p className="text-stone-700 dark:text-stone-300 leading-relaxed text-sm bg-white dark:bg-stone-900/80 p-3 rounded-lg border border-stone-200 dark:border-stone-700 whitespace-pre-wrap">
                {assignment.customInstructions || 'Entregar diretamente ao professor conforme orientações dadas em aula.'}
              </p>
            </div>

            <Field label="Anotação de entrega (opcional)" hint="Ex.: Enviado pelo WhatsApp ou entregue impresso ao professor.">
              <Input
                placeholder="Ex.: Entregue em mãos no início da aula."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>

            <p className="text-[11px] text-stone-400 dark:text-stone-500">
              * Ao confirmar, o professor verá no diário que você realizou a entrega para lançar a pontuação.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function StudentAnnouncements({ announcements }) {
  return (
    <>
      <PageHeader
        title="Mural de Avisos Acadêmicos"
        subtitle="Comunicados oficiais emitidos pela Direção e Secretaria do Seminário Teológico Aliança."
      />
      {announcements.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="Nenhum comunicado no mural"
            text="Não há avisos recentes publicados pela direção institucional."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {announcements.map((ann) => (
            <Card key={ann.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/40 px-2 py-0.5 rounded-md">
                    {ann.author || 'Direção Geral'}
                  </span>
                  {ann.important && (
                    <Badge tone="red" className="gap-1 font-medium">
                      <AlertCircle className="h-3 w-3" /> Urgente
                    </Badge>
                  )}
                </div>
                <span className="flex items-center gap-1 text-xs text-stone-400 dark:text-stone-500">
                  <Calendar className="h-3 w-3" /> {fmtDate(ann.date)}
                </span>
              </div>
              <div>
                <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">{ann.title}</h3>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-300 leading-relaxed whitespace-pre-line">
                  {ann.content}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
