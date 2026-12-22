import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Info,
  Mail,
  MessageSquare,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { ruleLabel, typeLabel } from '../../data/seed';
import { fmtDate, fmtDateTime, fmtGrade, isPast, personName } from '../../lib/format';
import { describeFormula, isNum, pointsTotal } from '../../lib/grades';
import { useStore } from '../../lib/store';
import { DisciplineForum } from '../../components/DisciplineForum';
import { LessonList } from '../../components/LessonList';
import {
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  StatusBadge,
  Tabs,
} from '../../components/ui';

function disciplineStatusBadge(discipline) {
  const st = discipline.status || (discipline.gradesClosed ? 'concluida' : 'em_andamento');
  if (st === 'concluida') return <Badge tone="green">Concluída / Arquivada</Badge>;
  if (st === 'futura') return <Badge tone="neutral">Futura / Planejada</Badge>;
  return <Badge tone="brand">Em Andamento</Badge>;
}

export function StudentDisciplineRoom({
  discipline,
  professor,
  rec,
  res,
  assignments = [],
  lessons = [],
  onBack,
  onOpenSubmit,
}) {
  const { data } = useStore();
  const [tab, setTab] = useState('notas');
  const [workFilter, setWorkFilter] = useState('todos');

  if (!discipline) {
    return (
      <Card>
        <EmptyState
          icon={FileText}
          title="Matéria não encontrada"
          text="Volte para a lista de matérias para selecionar uma disciplina válida."
        />
        <div className="flex justify-center pb-8">
          <Button variant="secondary" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
            Voltar para Minhas Matérias
          </Button>
        </div>
      </Card>
    );
  }

  const evaluations = discipline.evaluations || [];
  const safeRec = rec || { scores: {}, recovery: null, absences: 0 };
  const safeRes = res || { sum: null, final: null, total: null, maxPossible: pointsTotal(evaluations) || 10, status: 'sem_notas' };
  const maxPossible = safeRes.maxPossible || pointsTotal(evaluations) || 10.0;
  const passingGrade = Number(discipline.passingGrade ?? 7.0);
  const passingFormatted = passingGrade.toFixed(1).replace('.', ',');
  const maxAbsences = Number(discipline.maxAbsences ?? 15);
  const absences = Number(safeRec.absences ?? 0);

  const pendingAssignments = assignments.filter((a) => !a.submission);
  const submittedAssignments = assignments.filter((a) => a.submission);
  const visibleAssignments =
    workFilter === 'pendentes'
      ? pendingAssignments
      : workFilter === 'entregues'
      ? submittedAssignments
      : assignments;

  const forumTopicsCount = (data.forumTopics || []).filter((t) => t.disciplineId === discipline.id).length;

  return (
    <div className="space-y-6">
      {/* Botão Voltar + Cabeçalho da Matéria */}
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2">
          <ArrowLeft className="h-4 w-4" />
          Voltar para Minhas Matérias
        </Button>

        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#B48636] dark:text-[#E0A94E]">
                  {discipline.code}
                </span>
                {disciplineStatusBadge(discipline)}
                <span className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                  · Carga horária: {discipline.workload || 60}h
                </span>
              </div>

              <h1 className="font-serif text-2xl font-semibold tracking-tight text-[#1D1B18] dark:text-[#EDEDE8]">
                {discipline.name}
              </h1>

              <p className="text-xs sm:text-sm text-[#6E6A63] dark:text-[#9E9C96]">
                Docente: <strong className="font-medium text-[#1D1B18] dark:text-[#EDEDE8]">{personName(professor)}</strong>
                {discipline.schedule ? ` · ${discipline.schedule}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-4 self-start sm:self-center">
              <div className="text-left sm:text-right">
                <span className="block text-[11px] uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
                  Pontuação atual
                </span>
                <span className="text-2xl font-bold tabular-nums text-[#1D1B18] dark:text-[#EDEDE8]">
                  {fmtGrade(safeRes.final ?? safeRes.sum ?? safeRes.total)}
                  <span className="text-xs font-normal text-[#6E6A63] dark:text-[#9E9C96]">
                    {' '}
                    / {maxPossible.toFixed(1).replace('.', ',')}
                  </span>
                </span>
              </div>
              <StatusBadge status={safeRes.status} result={safeRes} />
            </div>
          </div>
        </Card>
      </div>

      {/* Navegação por abas da sala */}
      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'notas', label: 'Notas e Frequência' },
            { id: 'trabalhos', label: 'Trabalhos', count: pendingAssignments.length > 0 ? pendingAssignments.length : assignments.length },
            { id: 'aulas', label: 'Aulas e Links', count: lessons.length },
            { id: 'forum', label: 'Fórum', count: forumTopicsCount },
          ]}
        />
      </div>

      {/* ABA 1: NOTAS E FREQUÊNCIA */}
      {tab === 'notas' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <span className="text-xs font-medium text-[#6E6A63] dark:text-[#9E9C96]">Pontuação Acumulada</span>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums text-[#1D1B18] dark:text-[#EDEDE8]">
                  {fmtGrade(safeRes.final ?? safeRes.sum ?? safeRes.total)}
                  <span className="text-sm font-normal text-[#6E6A63] dark:text-[#9E9C96]">
                    {' '}
                    / {maxPossible.toFixed(1).replace('.', ',')}
                  </span>
                </p>
                <StatusBadge status={safeRes.status} result={safeRes} />
              </div>
              <p className="mt-1.5 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                Corte para aprovação direta: {passingFormatted} pontos
              </p>
            </Card>

            <Card className="p-5">
              <span className="text-xs font-medium text-[#6E6A63] dark:text-[#9E9C96]">Frequência e Faltas</span>
              <p
                className={`mt-2 text-2xl font-semibold tabular-nums ${
                  absences > maxAbsences
                    ? 'text-rose-600 dark:text-rose-400'
                    : absences >= Math.max(1, Math.floor(maxAbsences * 0.75))
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-[#1D1B18] dark:text-[#EDEDE8]'
                }`}
              >
                {absences}{' '}
                <span className="text-sm font-normal text-[#6E6A63] dark:text-[#9E9C96]">/ máx {maxAbsences}</span>
              </p>
              <p className="mt-1.5 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                {absences > maxAbsences
                  ? 'Limite máximo de faltas excedido'
                  : `Restam ${Math.max(0, maxAbsences - absences)} falta(s) antes do limite`}
              </p>
            </Card>

            <Card className="p-5">
              <span className="text-xs font-medium text-[#6E6A63] dark:text-[#9E9C96]">Critério de Aprovação</span>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[#1D1B18] dark:text-[#EDEDE8]">
                {passingFormatted} <span className="text-sm font-normal text-[#6E6A63] dark:text-[#9E9C96]">pts mínimos</span>
              </p>
              <p className="mt-1.5 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                Recuperação: {ruleLabel(discipline.recoveryRule)}
              </p>
            </Card>
          </div>

          {/* Cartões individuais de avaliações */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
              Detalhamento das Avaliações
            </h2>

            {evaluations.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Info}
                  title="Nenhuma avaliação configurada"
                  text="O docente ainda não definiu os instrumentos de avaliação desta disciplina."
                />
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {evaluations.map((ev) => {
                  const score = safeRec.scores?.[ev.id];
                  const hasScore = isNum(score);
                  return (
                    <Card key={ev.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium uppercase tracking-wider text-[#B48636] dark:text-[#E0A94E]">
                            {typeLabel(ev.type)}
                          </span>
                          <h3 className="mt-0.5 truncate text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]" title={ev.name}>
                            {ev.name}
                          </h3>
                        </div>
                        <Badge tone={hasScore ? 'brand' : 'neutral'}>
                          {hasScore ? 'Lançada' : 'Pendente'}
                        </Badge>
                      </div>

                      <div className="mt-4 flex items-baseline justify-between border-t border-black/[0.05] pt-3 dark:border-white/[0.06]">
                        <span className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">Pontuação</span>
                        <span className="text-lg font-bold tabular-nums text-[#1D1B18] dark:text-[#EDEDE8]">
                          {hasScore ? fmtGrade(Number(String(score).replace(',', '.'))) : '—'}
                          <span className="text-xs font-normal text-[#6E6A63] dark:text-[#9E9C96]">
                            {' '}
                            / {Number(ev.maxPoints).toFixed(1).replace('.', ',')} pts
                          </span>
                        </span>
                      </div>
                    </Card>
                  );
                })}

                {isNum(safeRec.recovery) && (
                  <Card className="border-amber-300/70 bg-amber-50/50 p-4 dark:border-amber-700/60 dark:bg-amber-950/30">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-medium uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          Avaliação Especial
                        </span>
                        <h3 className="mt-0.5 text-sm font-semibold text-amber-950 dark:text-amber-100">
                          Prova de Recuperação
                        </h3>
                      </div>
                      <Badge tone="amber">Registrada</Badge>
                    </div>

                    <div className="mt-4 flex items-baseline justify-between border-t border-amber-200/70 pt-3 dark:border-amber-800/50">
                      <span className="text-xs text-amber-800 dark:text-amber-300">Nota obtida</span>
                      <span className="text-lg font-bold tabular-nums text-amber-950 dark:text-amber-100">
                        {fmtGrade(Number(String(safeRec.recovery).replace(',', '.')))}
                        <span className="text-xs font-normal text-amber-700 dark:text-amber-300"> / 10,0</span>
                      </span>
                    </div>
                  </Card>
                )}
              </div>
            )}
          </div>

          {safeRes.needsRecovery && !isNum(safeRec.recovery) && (
            <Callout icon={Info} tone="amber">
              <strong>Atenção à recuperação:</strong> Sua pontuação atual ficou abaixo da nota mínima ({passingFormatted} pts). Regra vigente nesta disciplina: <strong>{ruleLabel(discipline.recoveryRule)}</strong>.
            </Callout>
          )}

          {/* Fórmula e critérios */}
          <Card className="p-5 space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
              Fórmula de Pontuação e Regras da Disciplina
            </p>
            <p className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
              {describeFormula(evaluations)}
            </p>
            <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
              Aprovação direta com soma mínima de <strong>{passingFormatted} pontos</strong>, máximo de{' '}
              <strong>{maxAbsences} faltas</strong> e recuperação via <strong>{ruleLabel(discipline.recoveryRule)}</strong>.
            </p>
          </Card>
        </div>
      )}

      {/* ABA 2: TRABALHOS */}
      {tab === 'trabalhos' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={workFilter}
              onChange={setWorkFilter}
              tabs={[
                { id: 'todos', label: 'Todos', count: assignments.length },
                { id: 'pendentes', label: 'Pendentes', count: pendingAssignments.length },
                { id: 'entregues', label: 'Entregues', count: submittedAssignments.length },
              ]}
            />
          </div>

          {visibleAssignments.length === 0 ? (
            <Card>
              <EmptyState
                icon={FileText}
                title="Nenhuma atividade neste filtro"
                text="Os trabalhos e atividades desta matéria aparecerão aqui."
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {visibleAssignments.map((a) => {
                const sub = a.submission;
                const maxPts = a.evalItem?.maxPoints ? Number(a.evalItem.maxPoints).toFixed(1).replace('.', ',') : null;
                const expired = a.dueDate ? isPast(a.dueDate) : false;
                const subType = a.submissionType || 'upload';

                return (
                  <Card key={a.id} className="p-5">
                    <div className="flex flex-col justify-between gap-3 border-b border-stone-100 pb-3 sm:flex-row sm:items-start dark:border-stone-800">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          {subType === 'upload' && (
                            <Badge tone="blue" className="gap-1">
                              <Upload className="h-3 w-3" /> Pela Plataforma (Arquivo)
                            </Badge>
                          )}
                          {subType === 'email' && (
                            <Badge tone="brand" className="gap-1">
                              <Mail className="h-3 w-3" /> Envio por E-mail
                            </Badge>
                          )}
                          {subType === 'custom' && (
                            <Badge tone="neutral" className="gap-1">
                              <MessageSquare className="h-3 w-3" /> Personalizado / WhatsApp
                            </Badge>
                          )}
                          {a.evalItem?.name && (
                            <span className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                              Avaliação: {a.evalItem.name}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1.5 text-base font-semibold text-stone-900 dark:text-stone-50">{a.title}</h3>

                        <p className="mt-1 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                          <Calendar className="h-3.5 w-3.5" /> Prazo final: <strong>{fmtDate(a.dueDate)}</strong>
                          {expired && !sub && (
                            <span className="font-semibold text-rose-600 dark:text-rose-400">(Prazo encerrado)</span>
                          )}
                        </p>
                      </div>

                      <div>
                        {sub ? (
                          sub.grade !== null ? (
                            <div className="text-right">
                              <span className="block text-xs text-stone-400">Pontos Obtidos</span>
                              <span className="text-lg font-bold text-brand-600 dark:text-brand-400">
                                {fmtGrade(sub.grade)}{' '}
                                {maxPts && <span className="text-xs font-normal text-stone-400">/ {maxPts} pts</span>}
                              </span>
                            </div>
                          ) : (
                            <Badge tone="amber">Aguardando correção</Badge>
                          )
                        ) : expired ? (
                          <Badge tone="red">Prazo encerrado</Badge>
                        ) : (
                          <Badge tone="amber">Pendente de envio</Badge>
                        )}
                      </div>
                    </div>

                    {a.description && (
                      <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-300">{a.description}</p>
                    )}

                    {subType === 'email' && a.destinationEmail && (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50/60 p-3 text-xs text-stone-700 dark:border-brand-900/50 dark:bg-brand-950/40 dark:text-stone-300">
                        <Mail className="h-4 w-4 shrink-0 text-brand-600" />
                        <span>
                          E-mail para envio: <strong>{a.destinationEmail}</strong>
                        </span>
                      </div>
                    )}

                    {subType === 'custom' && a.customInstructions && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700 dark:border-stone-800 dark:bg-stone-800/40 dark:text-stone-300">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
                        <div>
                          <strong className="block">Instruções do professor:</strong>
                          <p className="mt-0.5">{a.customInstructions}</p>
                        </div>
                      </div>
                    )}

                    {sub ? (
                      <div className="mt-4 space-y-3 border-t border-stone-100 pt-3 dark:border-stone-800">
                        <div className="flex flex-col justify-between gap-3 rounded-xl bg-stone-50 p-3 text-xs text-stone-600 sm:flex-row sm:items-center dark:bg-stone-800/40 dark:text-stone-300">
                          <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                            <div>
                              <span className="font-semibold text-stone-800 dark:text-stone-100">
                                {sub.fileName || 'Trabalho entregue'}
                              </span>
                              <span className="block text-[11px] text-stone-400">
                                {sub.fileSize ? `${sub.fileSize} · ` : ''}Entregue em {fmtDateTime(sub.submittedAt)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {sub.fileUrl && (
                              <a
                                href={sub.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={sub.fileName}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-600 dark:bg-stone-700 dark:text-stone-200 dark:hover:bg-stone-600"
                              >
                                <Download className="h-3.5 w-3.5" /> Ver meu arquivo
                              </a>
                            )}

                            {!expired && sub.grade === null && (
                              <Button size="sm" variant="secondary" onClick={() => onOpenSubmit(a)}>
                                <RefreshCw className="h-3.5 w-3.5" /> Substituir envio
                              </Button>
                            )}
                          </div>
                        </div>

                        {sub.studentNote && (
                          <div className="px-3 text-xs text-stone-500 dark:text-stone-400">
                            <strong>Minha observação:</strong> <em>"{sub.studentNote}"</em>
                          </div>
                        )}

                        {sub.feedback && (
                          <div className="space-y-1 rounded-xl border border-brand-200/50 bg-brand-50/60 p-3.5 dark:border-brand-800/50 dark:bg-brand-900/20">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-800 dark:text-brand-200">
                              <MessageSquare className="h-3.5 w-3.5" /> Parecer do Professor:
                            </div>
                            <p className="pl-5 text-xs italic text-stone-700 dark:text-stone-300">"{sub.feedback}"</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-4 flex justify-end">
                        {expired ? (
                          <Button disabled variant="secondary" className="cursor-not-allowed opacity-60">
                            Prazo encerrado
                          </Button>
                        ) : (
                          <Button onClick={() => onOpenSubmit(a)}>
                            <Upload className="h-4 w-4" /> Enviar trabalho
                          </Button>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: AULAS E LINKS */}
      {tab === 'aulas' && <LessonList lessons={lessons} />}

      {/* ABA 4: FÓRUM DA MATÉRIA */}
      {tab === 'forum' && <DisciplineForum discipline={discipline} />}
    </div>
  );
}
