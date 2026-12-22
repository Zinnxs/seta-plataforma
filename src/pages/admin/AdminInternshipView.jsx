import React, { useRef, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Plus,
  Edit3,
  Trash2,
  Building2,
  UserCheck,
  Calendar,
  Save,
  Hourglass,
  XCircle,
  ExternalLink,
  FileText,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Tabs,
  Modal,
  Field,
  Input,
  Select,
  Textarea,
  Callout,
  EmptyState,
  Avatar,
  cn,
} from '../../components/ui';
import { useStore } from '../../lib/store';
import { INTERNSHIP_CATEGORIES, internshipCategoryLabel } from '../../data/seed';
import { fmtDate, fmtSize } from '../../lib/format';
import { fmtHours } from '../student/StudentInternshipView';

export function formatRealDuration(realMinutes, fallbackCountedHours = 0) {
  const mins = Number(realMinutes) > 0 ? Number(realMinutes) : Math.round((Number(fallbackCountedHours) / 2) * 60);
  if (mins < 60) {
    return `${mins} min`;
  }
  const h = Math.floor(mins / 60);
  const rem = Math.round(mins % 60);
  return rem > 0 ? `${h}h ${rem}min` : `${h}h`;
}

function todayLocalYmd() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isImageAttachment(fileName = '', fileUrl = '') {
  return /\.(jpeg|jpg|png|webp)(\?|$)/i.test(fileName) || /\.(jpeg|jpg|png|webp)(\?|$)/i.test(fileUrl);
}

export function AdminInternshipView() {
  const {
    data,
    updateInternshipConfig,
    setStudentInternshipTarget,
    addAdminInternship,
    reviewInternship,
    deleteInternship,
  } = useStore();

  const internships = data.internships || [];
  const students = data.students || [];

  const pendingInternships = internships.filter((i) => i.status === 'em_analise');
  const pendingInternshipsCount = pendingInternships.length;

  const [mainTab, setMainTab] = useState(() => (pendingInternshipsCount > 0 ? 'pendentes' : 'alunos')); // 'pendentes' | 'alunos' | 'registros'
  const [studentFilterId, setStudentFilterId] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos'); // 'todos' | 'aprovado' | 'em_analise' | 'rejeitado'

  const config = data.internshipConfig || { defaultTargetHours: 100, studentTargets: {} };
  const [globalTargetInput, setGlobalTargetInput] = useState(String(config.defaultTargetHours || 100));
  const [savedGlobalMsg, setSavedGlobalMsg] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [preselectStudentId, setPreselectStudentId] = useState('');
  const [editingItem, setEditingItem] = useState(null);
  const [approvingItem, setApprovingItem] = useState(null);
  const [rejectingItem, setRejectingItem] = useState(null);

  const getStudentTarget = (studentId) => {
    const custom = config.studentTargets?.[studentId];
    return custom !== undefined && custom !== null ? Number(custom) : Number(config.defaultTargetHours) || 100;
  };

  // Invariante estrita: APENAS status === 'aprovado' soma horas, percentual e categorias
  const getStudentSummary = (studentId) => {
    const target = getStudentTarget(studentId);
    const allList = internships.filter((i) => i.studentId === studentId);
    const approvedList = allList.filter((i) => i.status === 'aprovado');
    const pendingCount = allList.filter((i) => i.status === 'em_analise').length;
    const approved =
      Math.round(
        approvedList.reduce((sum, i) => sum + Number(i.approvedHours ?? i.requestedHours ?? 0), 0) * 100
      ) / 100;
    const remaining = Math.max(0, Math.round((target - approved) * 100) / 100);
    const pct = target > 0 ? Math.min(100, Math.round((approved / target) * 100)) : 100;
    return { target, approved, remaining, pct, list: approvedList, allCount: allList.length, pendingCount };
  };

  const approvedInternships = internships.filter((i) => i.status === 'aprovado');

  const totalApprovedHours =
    Math.round(
      approvedInternships.reduce((sum, i) => sum + Number(i.approvedHours ?? i.requestedHours ?? 0), 0) * 100
    ) / 100;

  const completedStudentsCount = students.filter((s) => getStudentSummary(s.id).remaining === 0).length;

  const filteredInternships = internships.filter((item) => {
    if (studentFilterId !== 'todos' && item.studentId !== studentFilterId) return false;
    if (statusFilter !== 'todos' && item.status !== statusFilter) return false;
    return true;
  });

  const handleSaveGlobalTarget = () => {
    const num = Number(globalTargetInput);
    if (!num || num <= 0) return;
    updateInternshipConfig({ defaultTargetHours: num });
    setSavedGlobalMsg(true);
    setTimeout(() => setSavedGlobalMsg(false), 2500);
  };

  const openDirectAdd = (studentId = '') => {
    setPreselectStudentId(studentId || students[0]?.id || '');
    setAddModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lançamento e Gestão de Horas de Estágio"
        subtitle="Analise solicitações enviadas pelos alunos ou lance horas diretamente após conferência do documento assinado."
        actions={
          <Button onClick={() => openDirectAdd('')}>
            <Plus className="h-4 w-4" /> Lançar Horas de Estágio
          </Button>
        }
      />

      {/* 3 Cards de Resumo da Direção + Configuração da Meta Global */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
            Alunos com Estágio Concluído
          </span>
          <div className="my-2 font-serif text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {completedStudentsCount} / {students.length}
          </div>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            Alunos que atingiram 100% da carga horária aprovada
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
            Horas Aprovadas (Total)
          </span>
          <div className="my-2 font-serif text-3xl font-bold text-[#9E6C1B] dark:text-[#E0A94E] tabular-nums">
            {fmtHours(totalApprovedHours)}
          </div>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            {approvedInternships.length} aprovado(s) ·{' '}
            <strong>{pendingInternshipsCount} pendente(s)</strong>
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
            Meta Global Padrão do Curso
          </span>
          <div className="my-2 flex items-center gap-2">
            <Input
              type="number"
              min="1"
              max="1000"
              step="5"
              value={globalTargetInput}
              onChange={(e) => setGlobalTargetInput(e.target.value)}
              className="w-24 font-serif text-lg font-bold"
            />
            <span className="text-xs font-semibold text-[#6E6A63] dark:text-[#9E9C96]">horas</span>
            <Button size="sm" variant="secondary" onClick={handleSaveGlobalTarget}>
              <Save className="h-3.5 w-3.5" /> {savedGlobalMsg ? 'Salvo!' : 'Salvar'}
            </Button>
          </div>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            Aplicada a todos os alunos sem meta individual
          </p>
        </Card>
      </div>

      {/* Navegação Interna da Direção */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Tabs
          value={mainTab}
          onChange={setMainTab}
          className="overflow-x-auto max-w-full"
          tabs={[
            { id: 'pendentes', label: 'Pendentes de Aprovação', count: pendingInternshipsCount },
            { id: 'alunos', label: 'Progresso por Aluno', count: students.length },
            { id: 'registros', label: 'Histórico de Estágios', count: internships.length },
          ]}
        />

        {mainTab === 'registros' && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs h-9 w-full sm:w-48"
              aria-label="Filtrar por status"
            >
              <option value="todos">Status: Todos ({internships.length})</option>
              <option value="aprovado">Aprovados</option>
              <option value="em_analise">Em Análise</option>
              <option value="rejeitado">Rejeitados</option>
            </Select>

            <Select
              value={studentFilterId}
              onChange={(e) => setStudentFilterId(e.target.value)}
              className="text-xs h-9 w-full sm:w-64"
              aria-label="Filtrar por aluno"
            >
              <option value="todos">Aluno: Todos ({students.length})</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.enrollment})
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {/* ABA 1: SOLICITAÇÕES PENDENTES DE APROVAÇÃO */}
      {mainTab === 'pendentes' && (
        <div className="space-y-3">
          {pendingInternships.length === 0 ? (
            <Card>
              <EmptyState
                icon={CheckCircle2}
                title="Nenhuma solicitação pendente de análise"
                text="Todas as solicitações de estágio enviadas pelos alunos já foram analisadas pela Direção."
              />
            </Card>
          ) : (
            pendingInternships.map((item) => {
              const st = students.find((s) => s.id === item.studentId);
              const requestedHours = Number(item.requestedHours ?? 0);
              const showImgPreview = item.fileUrl && isImageAttachment(item.fileName, item.fileUrl);

              return (
                <Card key={item.id} className="p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] pb-3.5">
                    <div className="flex items-start gap-3 min-w-0">
                      <Avatar name={st?.name || 'Aluno'} />
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#9E6C1B] dark:text-[#E0A94E]">
                            {st ? `${st.name} (${st.enrollment} · Turma ${st.year || '2027'})` : 'Aluno não identificado'}
                          </span>
                          <Badge tone="blue" className="font-mono text-[11px]">
                            {internshipCategoryLabel(item.category)}
                          </Badge>
                          <Badge tone="amber" className="gap-1">
                            <Hourglass className="h-3 w-3" /> Aguardando Aprovação
                          </Badge>
                        </div>
                        <h3 className="text-base font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button size="sm" onClick={() => setApprovingItem(item)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Aprovar
                      </Button>
                      <Button size="sm" variant="dangerSolid" onClick={() => setRejectingItem(item)}>
                        <XCircle className="h-3.5 w-3.5" /> Rejeitar
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Local/Igreja:</strong> {item.location}
                    </span>
                    {item.supervisor && (
                      <span className="inline-flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                        <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Supervisor:</strong> {item.supervisor}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Data:</strong> {fmtDate(item.date)}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#9E6C1B] dark:text-[#E0A94E]">
                      Real: {formatRealDuration(item.realDurationMinutes, requestedHours)} → Solicitado (2×):{' '}
                      {fmtHours(requestedHours)}
                    </span>
                  </div>

                  {item.studentNotes && (
                    <div className="rounded-lg p-3 text-xs border border-black/[0.05] dark:border-white/[0.07] bg-stone-50/70 dark:bg-white/[0.02] text-[#6E6A63] dark:text-[#9E9C96]">
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Observações do aluno:</strong>{' '}
                      {item.studentNotes}
                    </div>
                  )}

                  {item.fileUrl ? (
                    <div className="space-y-2.5 rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-stone-50/80 dark:bg-white/[0.02] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-[#6E6A63] dark:text-[#9E9C96] min-w-0">
                          <FileText className="h-4 w-4 text-[#9E6C1B] dark:text-[#E0A94E] shrink-0" />
                          <span className="font-mono truncate">{item.fileName || 'Folha de estágio'}</span>
                          {item.fileSize > 0 && <span className="opacity-75">({fmtSize(item.fileSize)})</span>}
                        </span>
                        <a
                          href={item.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-[#9E6C1B] dark:text-[#E0A94E] hover:underline shrink-0"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Ver / Baixar Folha
                        </a>
                      </div>
                      {showImgPreview && (
                        <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-black/5 dark:bg-black/30 p-2 flex justify-center max-h-48 overflow-hidden">
                          <img
                            src={item.fileUrl}
                            alt={item.fileName || 'Folha de estágio'}
                            className="max-h-44 object-contain rounded"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#6E6A63] dark:text-[#9E9C96] italic">
                      Nenhum anexo enviado pelo aluno (folha física será entregue/conferida na secretaria).
                    </p>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* ABA 2: PROGRESSO E META INDIVIDUAL POR ALUNO */}
      {mainTab === 'alunos' && (
        <Card className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {students.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Nenhum aluno cadastrado"
              text="Cadastre os alunos na aba 'Alunos e Professores' para lançar suas horas de estágio."
            />
          ) : (
            students.map((st) => {
              const sum = getStudentSummary(st.id);
              const customVal = config.studentTargets?.[st.id] ?? '';
              const isCompleted = sum.remaining === 0;

              return (
                <div
                  key={st.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <Avatar name={st.name} />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">{st.name}</h4>
                        <span className="font-mono text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                          ({st.enrollment} · Turma {st.year || '2027'})
                        </span>
                        {isCompleted && (
                          <Badge tone="green" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Estágio Concluído
                          </Badge>
                        )}
                        {sum.pendingCount > 0 && (
                          <Badge tone="amber" className="gap-1">
                            <Hourglass className="h-3 w-3" /> {sum.pendingCount} pendente(s)
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                        <span>
                          Aprovadas:{' '}
                          <strong className="text-emerald-700 dark:text-emerald-400">{fmtHours(sum.approved)}</strong>
                        </span>
                        <span>
                          Quanto Falta:{' '}
                          <strong
                            className={
                              isCompleted
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-[#9E6C1B] dark:text-[#E0A94E]'
                            }
                          >
                            {fmtHours(sum.remaining)}
                          </strong>
                        </span>
                        <span>
                          Meta Exigida: <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">{fmtHours(sum.target)}</strong>
                        </span>
                      </div>

                      <div className="h-2 w-full max-w-md rounded-full bg-stone-200/80 dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            isCompleted ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-[#B48636] dark:bg-[#E0A94E]'
                          )}
                          style={{ width: `${sum.pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[#6E6A63] dark:text-[#9E9C96] whitespace-nowrap">Meta Individual:</span>
                      <Input
                        type="number"
                        min="0"
                        max="1000"
                        step="5"
                        placeholder={`${config.defaultTargetHours || 100}h`}
                        value={customVal}
                        onChange={(e) => setStudentInternshipTarget(st.id, e.target.value)}
                        className="w-24 h-8 text-xs"
                        title="Deixe em branco para usar a meta global padrão"
                      />
                    </div>

                    <Button size="sm" onClick={() => openDirectAdd(st.id)}>
                      <Plus className="h-3.5 w-3.5" /> Lançar Horas
                    </Button>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setStudentFilterId(st.id);
                        setStatusFilter('todos');
                        setMainTab('registros');
                      }}
                    >
                      Ver Estágios ({sum.allCount})
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </Card>
      )}

      {/* ABA 3: HISTÓRICO DE ESTÁGIOS */}
      {mainTab === 'registros' && (
        <div className="space-y-3">
          {filteredInternships.length === 0 ? (
            <Card>
              <EmptyState
                icon={Clock}
                title="Nenhum registro encontrado"
                text="Ajuste os filtros acima ou clique em 'Lançar Horas de Estágio' no topo para registrar uma atividade prática."
              />
            </Card>
          ) : (
            filteredInternships.map((item) => {
              const st = students.find((s) => s.id === item.studentId);
              const isApproved = item.status === 'aprovado';
              const isPending = item.status === 'em_analise';
              const isRejected = item.status === 'rejeitado';
              const hours = isApproved
                ? Number(item.approvedHours ?? item.requestedHours ?? 0)
                : Number(item.requestedHours ?? 0);

              return (
                <Card key={item.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#9E6C1B] dark:text-[#E0A94E]">
                          {st ? `${st.name} (${st.enrollment})` : 'Aluno'}
                        </span>
                        <Badge tone="blue" className="font-mono text-[11px]">
                          {internshipCategoryLabel(item.category)}
                        </Badge>
                        {isApproved && (
                          <Badge tone="green" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> {fmtHours(hours)} aprovadas
                          </Badge>
                        )}
                        {isPending && (
                          <Badge tone="amber" className="gap-1">
                            <Hourglass className="h-3 w-3" /> Em análise · {fmtHours(hours)}
                          </Badge>
                        )}
                        {isRejected && (
                          <Badge tone="red" className="gap-1">
                            <XCircle className="h-3 w-3" /> Rejeitado
                          </Badge>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">{item.title}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isPending && (
                        <>
                          <Button size="sm" onClick={() => setApprovingItem(item)}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Aprovar
                          </Button>
                          <Button size="sm" variant="dangerSolid" onClick={() => setRejectingItem(item)}>
                            <XCircle className="h-3.5 w-3.5" /> Rejeitar
                          </Button>
                        </>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => setEditingItem(item)}>
                        <Edit3 className="h-3.5 w-3.5" /> Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => deleteInternship(item.id)}
                        title="Excluir registro de estágio"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Local/Igreja:</strong> {item.location}
                    </span>
                    {item.supervisor && (
                      <span className="inline-flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                        <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Supervisor:</strong> {item.supervisor}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Data:</strong> {fmtDate(item.date)}
                    </span>
                    <span className="font-mono text-[11px] text-[#9E6C1B] dark:text-[#E0A94E]">
                      Duração real: {formatRealDuration(item.realDurationMinutes, hours)} → Contabilizado (2×): {fmtHours(hours)}
                    </span>
                  </div>

                  {item.studentNotes && (
                    <div className="rounded-lg p-3 text-xs border border-black/[0.05] dark:border-white/[0.07] bg-stone-50/70 dark:bg-white/[0.02] text-[#6E6A63] dark:text-[#9E9C96]">
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Observações do aluno:</strong> {item.studentNotes}
                    </div>
                  )}

                  {item.fileUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-stone-50/80 dark:bg-white/[0.02] px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-2 text-[#6E6A63] dark:text-[#9E9C96] min-w-0">
                        <FileText className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E] shrink-0" />
                        <span className="font-mono truncate">{item.fileName || 'Folha de estágio'}</span>
                        {item.fileSize > 0 && <span className="opacity-75">({fmtSize(item.fileSize)})</span>}
                      </span>
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#9E6C1B] dark:text-[#E0A94E] hover:underline shrink-0"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Ver / Baixar Folha
                      </a>
                    </div>
                  )}

                  {item.reviewNotes && (
                    <div
                      className={cn(
                        'rounded-lg p-3 text-xs border-l-2',
                        isRejected
                          ? 'border-l-rose-500 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
                          : 'border-l-[#B48636] bg-stone-100/80 dark:bg-white/[0.04] text-[#6E6A63] dark:text-[#9E9C96]'
                      )}
                    >
                      <strong className={isRejected ? '' : 'text-[#1D1B18] dark:text-[#EDEDE8]'}>
                        {isRejected ? 'Motivo da recusa:' : 'Observação da Direção:'}
                      </strong>{' '}
                      {item.reviewNotes}
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {addModalOpen && (
        <AdminInternshipFormModal
          students={students}
          initialStudentId={preselectStudentId}
          onClose={() => setAddModalOpen(false)}
          onSave={async (payload, selectedFile) => {
            const res = await addAdminInternship(payload, selectedFile);
            if (res?.success !== false) {
              setAddModalOpen(false);
            }
            return res;
          }}
        />
      )}

      {editingItem && (
        <AdminInternshipFormModal
          students={students}
          existingItem={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={async (patch, selectedFile) => {
            const nextStatus = editingItem.status || 'aprovado';
            const res = await reviewInternship(
              editingItem.id,
              {
                ...patch,
                approvedHours: nextStatus === 'aprovado' ? patch.approvedHours : null,
                status: nextStatus,
              },
              selectedFile
            );
            if (res?.success !== false) {
              setEditingItem(null);
            }
            return res;
          }}
        />
      )}

      {approvingItem && (
        <ApproveInternshipModal
          item={approvingItem}
          student={students.find((s) => s.id === approvingItem.studentId)}
          onClose={() => setApprovingItem(null)}
          onConfirm={async ({ approvedHours, reviewNotes }) => {
            const res = await reviewInternship(approvingItem.id, {
              status: 'aprovado',
              approvedHours,
              reviewNotes,
            });
            if (res?.success !== false) {
              setApprovingItem(null);
            }
            return res;
          }}
        />
      )}

      {rejectingItem && (
        <RejectInternshipModal
          item={rejectingItem}
          student={students.find((s) => s.id === rejectingItem.studentId)}
          onClose={() => setRejectingItem(null)}
          onConfirm={async (reviewNotes) => {
            const res = await reviewInternship(rejectingItem.id, {
              status: 'rejeitado',
              reviewNotes,
            });
            if (res?.success !== false) {
              setRejectingItem(null);
            }
            return res;
          }}
        />
      )}
    </div>
  );
}

function ApproveInternshipModal({ item, student, onClose, onConfirm }) {
  const defaultHours = Number(item.requestedHours ?? 0);
  const [approvedHoursInput, setApprovedHoursInput] = useState(String(defaultHours));
  const [reviewNotes, setReviewNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const parsedHours = Number(approvedHoursInput);
  const valid = !Number.isNaN(parsedHours) && parsedHours > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!valid || saving) return;
    setErrorMsg('');
    setSaving(true);
    try {
      const res = await onConfirm({
        approvedHours: Math.round(parsedHours * 100) / 100,
        reviewNotes: reviewNotes.trim(),
      });
      if (res?.success === false) {
        setErrorMsg(res.error || 'Erro ao aprovar solicitação.');
        setSaving(false);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Erro inesperado ao aprovar solicitação.');
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title="Aprovar Solicitação de Estágio"
      description={
        student
          ? `Homologação para ${student.name} (${student.enrollment}) — ${item.title}`
          : item.title
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button disabled={!valid || saving} onClick={handleSubmit}>
            <CheckCircle2 className="h-4 w-4" />
            {saving ? 'Aprovando...' : `Confirmar Aprovação (${fmtHours(valid ? parsedHours : 0)})`}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <Callout icon={AlertCircle} tone="red">
            {errorMsg}
          </Callout>
        )}

        <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-stone-50/70 dark:bg-white/[0.03] p-3.5 text-xs space-y-1">
          <div className="flex justify-between gap-2">
            <span className="text-[#6E6A63] dark:text-[#9E9C96]">Duração real informada:</span>
            <strong className="font-mono text-[#1D1B18] dark:text-[#EDEDE8]">
              {formatRealDuration(item.realDurationMinutes, defaultHours)}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#6E6A63] dark:text-[#9E9C96]">Horas solicitadas (regra 2×):</span>
            <strong className="font-mono text-[#9E6C1B] dark:text-[#E0A94E]">
              {fmtHours(defaultHours)}
            </strong>
          </div>
        </div>

        <Field
          label="Horas aprovadas a contabilizar (2×) *"
          hint="Você pode manter o valor calculado ou ajustar conforme conferência da folha assinada."
        >
          <Input
            type="number"
            min="0.1"
            max="500"
            step="0.25"
            value={approvedHoursInput}
            onChange={(e) => setApprovedHoursInput(e.target.value)}
            required
          />
        </Field>

        <Field label="Observação da Direção (Opcional)">
          <Textarea
            rows={3}
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Ex.: Folha assinada conferida pela secretaria. Horas homologadas."
          />
        </Field>
      </form>
    </Modal>
  );
}

function RejectInternshipModal({ item, student, onClose, onConfirm }) {
  const [reviewNotes, setReviewNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const valid = reviewNotes.trim().length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!valid || saving) return;
    setErrorMsg('');
    setSaving(true);
    try {
      const res = await onConfirm(reviewNotes.trim());
      if (res?.success === false) {
        setErrorMsg(res.error || 'Erro ao rejeitar solicitação.');
        setSaving(false);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Erro inesperado ao rejeitar solicitação.');
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title="Rejeitar Solicitação de Estágio"
      description={
        student
          ? `Solicitação de ${student.name} (${student.enrollment}) — ${item.title}`
          : item.title
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button variant="dangerSolid" disabled={!valid || saving} onClick={handleSubmit}>
            <XCircle className="h-4 w-4" />
            {saving ? 'Rejeitando...' : 'Confirmar Rejeição'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <Callout icon={AlertCircle} tone="red">
            {errorMsg}
          </Callout>
        )}

        <Callout icon={AlertCircle} tone="amber">
          Registros rejeitados não são somados à carga horária do aluno. Informe o motivo para orientar o estudante.
        </Callout>

        <Field
          label="Justificativa / Motivo da Rejeição *"
          hint="Esta justificativa ficará visível para o aluno no portal."
        >
          <Textarea
            rows={3}
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Ex.: A folha enviada está sem assinatura do pastor supervisor ou a data não corresponde ao período."
            required
          />
        </Field>
      </form>
    </Modal>
  );
}

function AdminInternshipFormModal({ students, initialStudentId, existingItem, onClose, onSave }) {
  const isEditing = Boolean(existingItem);

  const initialRealMins = existingItem
    ? Number(existingItem.realDurationMinutes) ||
      Math.round((Number(existingItem.approvedHours ?? existingItem.requestedHours ?? 1) / 2) * 60)
    : 30;
  const initialUnit = initialRealMins >= 60 && initialRealMins % 60 === 0 ? 'h' : 'min';
  const initialDurationVal =
    initialUnit === 'h' ? String(initialRealMins / 60) : String(initialRealMins);

  const [studentId, setStudentId] = useState(
    existingItem?.studentId || initialStudentId || students[0]?.id || ''
  );
  const [title, setTitle] = useState(existingItem?.title || '');
  const [category, setCategory] = useState(existingItem?.category || 'pregacao');
  const [durationVal, setDurationVal] = useState(isEditing ? initialDurationVal : '30');
  const [durationUnit, setDurationUnit] = useState(isEditing ? initialUnit : 'min');
  const [location, setLocation] = useState(existingItem?.location || '');
  const [supervisor, setSupervisor] = useState(existingItem?.supervisor || '');
  const [date, setDate] = useState(existingItem?.date || todayLocalYmd());
  const [reviewNotes, setReviewNotes] = useState(existingItem?.reviewNotes || '');
  const [selectedFile, setSelectedFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef(null);

  const rawNum = Number(durationVal) || 0;
  const realDurationMinutes = durationUnit === 'min' ? Math.round(rawNum) : Math.round(rawNum * 60);
  const countedHours = Math.round((realDurationMinutes / 60) * 2 * 100) / 100;

  const valid = studentId && title.trim() && location.trim() && date && realDurationMinutes > 0;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setErrorMsg('');
    setSelectedFile(file);
  };

  const clearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!valid || saving) return;
    setErrorMsg('');
    setSaving(true);
    try {
      const res = await onSave(
        {
          studentId,
          title: title.trim(),
          category,
          location: location.trim(),
          supervisor: supervisor.trim(),
          date,
          realDurationMinutes,
          requestedHours: countedHours,
          approvedHours: countedHours,
          reviewNotes: reviewNotes.trim(),
        },
        selectedFile
      );
      if (res?.success === false) {
        setErrorMsg(res.error || 'Não foi possível salvar o registro de estágio.');
        setSaving(false);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Erro inesperado ao salvar o registro de estágio.');
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title={isEditing ? 'Editar Registro de Estágio' : 'Lançar Horas de Estágio'}
      description="Informe a duração real em minutos ou horas. O sistema multiplica automaticamente por 2 (regra do dobro de horas do SETA)."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button disabled={!valid || saving} onClick={handleSubmit}>
            {saving
              ? 'Salvando...'
              : isEditing
              ? `Salvar (${fmtHours(countedHours)})`
              : `Lançar ${fmtHours(countedHours)} (2×)`}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <Callout icon={AlertCircle} tone="red">
            {errorMsg}
          </Callout>
        )}

        {!isEditing && (
          <Field label="Aluno *">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              {students.length === 0 && <option value="">Nenhum aluno cadastrado</option>}
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.enrollment} · Turma {s.year || '2027'})
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Título / Descrição da Atividade *">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Pregação no Culto ou Aula na EBD"
              required
            />
          </Field>

          <Field label="Categoria Ministerial *">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {INTERNSHIP_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            label="Duração Real da Atividade *"
            hint={`Contabilizado no estágio (2×): ${fmtHours(countedHours)}`}
          >
            <Input
              type="number"
              min="1"
              max="600"
              step="0.5"
              value={durationVal}
              onChange={(e) => setDurationVal(e.target.value)}
              placeholder="Ex.: 30"
              required
            />
          </Field>

          <Field
            label="Unidade de Tempo *"
            hint={`Tempo real: ${formatRealDuration(realDurationMinutes)} × 2 = ${fmtHours(countedHours)}`}
          >
            <Select value={durationUnit} onChange={(e) => setDurationUnit(e.target.value)}>
              <option value="min">Minutos (ex: 30 min = 1h)</option>
              <option value="h">Horas (ex: 1h = 2h)</option>
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Local / Igreja *">
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex.: Igreja Presbiteriana Central — VR"
              required
            />
          </Field>

          <Field label="Supervisor / Pastor Responsável">
            <Input
              value={supervisor}
              onChange={(e) => setSupervisor(e.target.value)}
              placeholder="Ex.: Pr. Marcos Vinícius"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Data de Realização *">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>

          <Field label="Observação (Opcional)">
            <Input
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Ex.: Ficha oficial conferida e assinada."
            />
          </Field>
        </div>

        <Field
          label="Anexo da folha de estágio (Opcional)"
          hint="Formatos aceitos: PDF, PNG, JPG, JPEG ou WEBP (máximo 15 MB)."
        >
          <div className="space-y-2">
            {existingItem?.fileUrl && !selectedFile && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-stone-50 dark:bg-white/[0.03] px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#6E6A63] dark:text-[#9E9C96] min-w-0">
                  <FileText className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E] shrink-0" />
                  <span className="truncate font-mono">{existingItem.fileName || 'Anexo atual'}</span>
                  <span className="text-[11px] opacity-75">(mantido se não substituir)</span>
                </span>
                <a
                  href={existingItem.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#9E6C1B] dark:text-[#E0A94E] hover:underline shrink-0"
                >
                  <ExternalLink className="h-3 w-3" /> Ver
                </a>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
              >
                <Upload className="h-3.5 w-3.5" />
                {selectedFile
                  ? 'Trocar arquivo'
                  : existingItem?.fileUrl
                  ? 'Substituir anexo'
                  : 'Anexar folha (opcional)'}
              </Button>

              {selectedFile && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-stone-50 dark:bg-white/[0.03] px-2.5 py-1 text-xs">
                  <FileText className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                  <span className="font-mono truncate max-w-[200px]">{selectedFile.name}</span>
                  <span className="text-[#6E6A63] dark:text-[#9E9C96]">({fmtSize(selectedFile.size)})</span>
                  <button
                    type="button"
                    onClick={clearFile}
                    className="text-[#6E6A63] hover:text-rose-600 cursor-pointer"
                    aria-label="Remover arquivo selecionado"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </Field>
      </form>
    </Modal>
  );
}
