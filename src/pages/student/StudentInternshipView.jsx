import React, { useRef, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Building2,
  UserCheck,
  Calendar,
  Plus,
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
  cn,
} from '../../components/ui';
import { useStore } from '../../lib/store';
import { INTERNSHIP_CATEGORIES, internshipCategoryLabel } from '../../data/seed';
import { fmtDate, fmtSize } from '../../lib/format';

export function fmtHours(num) {
  const n = Math.round((Number(num) || 0) * 100) / 100;
  return `${String(n).replace('.', ',')}h`;
}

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

export function StudentInternshipView({ student }) {
  const { data, submitStudentInternship } = useStore();
  const [statusFilter, setStatusFilter] = useState('todas'); // 'todas' | 'em_analise' | 'aprovado' | 'rejeitado'
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  const config = data.internshipConfig || { defaultTargetHours: 100, studentTargets: {} };
  const isCustomTarget = config.studentTargets && config.studentTargets[student.id] !== undefined;
  const targetHours = Number(isCustomTarget ? config.studentTargets[student.id] : config.defaultTargetHours) || 100;

  const allStudentInternships = (data.internships || []).filter((i) => i.studentId === student.id);

  // Invariante estrita: APENAS status === 'aprovado' soma horas, barra de progresso e categorias
  const approvedInternships = allStudentInternships.filter((i) => i.status === 'aprovado');
  const pendingInternships = allStudentInternships.filter((i) => i.status === 'em_analise');
  const rejectedInternships = allStudentInternships.filter((i) => i.status === 'rejeitado');

  const approvedHours =
    Math.round(
      approvedInternships.reduce(
        (sum, i) => sum + Number(i.approvedHours ?? i.requestedHours ?? 0),
        0
      ) * 100
    ) / 100;

  const remainingHours = Math.max(0, Math.round((targetHours - approvedHours) * 100) / 100);
  const pct = targetHours > 0 ? Math.min(100, Math.round((approvedHours / targetHours) * 100)) : 100;
  const isCompleted = remainingHours === 0;

  const categoryBreakdown = INTERNSHIP_CATEGORIES.map((cat) => {
    const hrs =
      Math.round(
        approvedInternships
          .filter((i) => i.category === cat.id)
          .reduce((sum, i) => sum + Number(i.approvedHours ?? i.requestedHours ?? 0), 0) * 100
      ) / 100;
    return { ...cat, hrs };
  });

  const filteredInternships = allStudentInternships.filter((item) => {
    if (statusFilter === 'todas') return true;
    return item.status === statusFilter;
  });

  const handleSubmitRequest = async (payload, selectedFile) => {
    const res = await submitStudentInternship(student.id, payload, selectedFile);
    if (res?.success) {
      setRequestModalOpen(false);
      setStatusFilter((prev) => (prev === 'aprovado' || prev === 'rejeitado' ? 'em_analise' : prev));
      setFeedbackBanner('Solicitação enviada com sucesso! Suas horas ficarão "Em análise pela Direção" até a homologação.');
      setTimeout(() => setFeedbackBanner(null), 6000);
    }
    return res;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Horas de Estágio Supervisionado"
        subtitle={`${student.course || 'Bacharel em Teologia'} · Matrícula ${student.enrollment || '—'} · Turma ${student.year || '2027'}`}
        actions={
          <Button onClick={() => setRequestModalOpen(true)}>
            <Plus className="h-4 w-4" /> Solicitar Horas de Estágio
          </Button>
        }
      />

      {feedbackBanner && (
        <Callout icon={CheckCircle2} tone="brand">
          {feedbackBanner}
        </Callout>
      )}

      {/* 3 Cards de Destaque: Quantidade Atual, Quanto Falta e Meta */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
            Quantidade Atual (Aprovadas)
          </span>
          <div className="my-2 font-serif text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {fmtHours(approvedHours)}
          </div>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96] flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {pendingInternships.length > 0
                ? `${pendingInternships.length} solicitação(ões) aguardando análise`
                : 'Horas homologadas pela Direção Geral'}
            </span>
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
            Quanto Falta
          </span>
          <div
            className={cn(
              'my-2 font-serif text-3xl font-bold tabular-nums',
              isCompleted ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#9E6C1B] dark:text-[#E0A94E]'
            )}
          >
            {isCompleted ? '0h (Concluído!)' : fmtHours(remainingHours)}
          </div>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            {isCompleted
              ? 'Carga horária mínima exigida atingida com sucesso!'
              : `Restam ${fmtHours(remainingHours)} para completar o estágio`}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]">
            Carga Horária Total Exigida
          </span>
          <div className="my-2 font-serif text-3xl font-bold text-[#1D1B18] dark:text-[#EDEDE8] tabular-nums">
            {fmtHours(targetHours)}
          </div>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            {isCustomTarget ? 'Meta individual definida pela Direção' : 'Carga horária oficial do curso'}
          </p>
        </Card>
      </div>

      {/* Barra de Progresso Geral + Distribuição por Categoria Ministerial */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
              Progresso do Estágio Supervisionado
            </h2>
            <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96] mt-0.5">
              Você cumpriu <strong>{fmtHours(approvedHours)}</strong> de <strong>{fmtHours(targetHours)}</strong> exigidas ({pct}%). Somente horas aprovadas pela Direção entram nesta contagem.
            </p>
          </div>
          <span
            className={cn(
              'font-mono text-sm font-bold',
              isCompleted ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#9E6C1B] dark:text-[#E0A94E]'
            )}
          >
            {pct}% CONCLUÍDO
          </span>
        </div>

        <div className="h-3 w-full rounded-full bg-stone-200/80 dark:bg-white/[0.07] overflow-hidden border border-black/[0.04] dark:border-white/[0.06]">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-300',
              isCompleted
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : 'bg-[#B48636] dark:bg-[#E0A94E]'
            )}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96] mb-2.5">
            Horas Aprovadas por Categoria Ministerial
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {categoryBreakdown.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-stone-50/70 dark:bg-white/[0.02] px-3 py-2"
              >
                <span className="text-xs text-[#6E6A63] dark:text-[#9E9C96] truncate">{cat.label}</span>
                <span className="font-mono text-xs font-bold text-[#1D1B18] dark:text-[#EDEDE8] shrink-0">
                  {fmtHours(cat.hrs)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Lista de Solicitações e Estágios do Aluno */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-serif text-lg font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
            Meus Registros de Estágio ({allStudentInternships.length})
          </h2>

          <Tabs
            value={statusFilter}
            onChange={setStatusFilter}
            className="overflow-x-auto max-w-full"
            tabs={[
              { id: 'todas', label: 'Todas', count: allStudentInternships.length },
              { id: 'em_analise', label: 'Em Análise', count: pendingInternships.length },
              { id: 'aprovado', label: 'Aprovadas', count: approvedInternships.length },
              { id: 'rejeitado', label: 'Rejeitadas', count: rejectedInternships.length },
            ]}
          />
        </div>

        {filteredInternships.length === 0 ? (
          <Card>
            <EmptyState
              icon={Clock}
              title={
                allStudentInternships.length === 0
                  ? 'Nenhum estágio registrado até o momento'
                  : 'Nenhum registro nesta categoria de status'
              }
              text={
                allStudentInternships.length === 0
                  ? 'Clique em "Solicitar Horas de Estágio" no topo para enviar sua atividade prática para análise da Direção.'
                  : 'Alterne os filtros acima para visualizar seus demais registros.'
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredInternships.map((item) => {
              const isApproved = item.status === 'aprovado';
              const isPending = item.status === 'em_analise';
              const isRejected = item.status === 'rejeitado';
              const displayHours = isApproved
                ? Number(item.approvedHours ?? item.requestedHours ?? 0)
                : Number(item.requestedHours ?? 0);

              return (
                <Card key={item.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08] pb-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="blue" className="font-mono text-[11px]">
                          {internshipCategoryLabel(item.category)}
                        </Badge>
                        {isApproved && (
                          <Badge tone="green" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Homologado pela Direção
                          </Badge>
                        )}
                        {isPending && (
                          <Badge tone="amber" className="gap-1">
                            <Hourglass className="h-3 w-3" /> Em análise pela Direção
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

                    <div className="self-start sm:text-right rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-stone-50/80 dark:bg-white/[0.03] px-3.5 py-2 shrink-0">
                      <div
                        className={cn(
                          'font-serif text-xl font-bold tabular-nums',
                          isApproved
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isPending
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400 line-through'
                        )}
                      >
                        {fmtHours(displayHours)}
                      </div>
                      <span className="block text-[10px] text-[#6E6A63] dark:text-[#9E9C96]">
                        {isApproved
                          ? 'Contabilizadas (2×)'
                          : isPending
                          ? 'Solicitado (2×) · Não somado'
                          : 'Não contabilizado'}
                      </span>
                      <span className="block font-mono text-[10px] text-[#9E6C1B] dark:text-[#E0A94E] mt-0.5">
                        Real: {formatRealDuration(item.realDurationMinutes, displayHours)}
                      </span>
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
                  </div>

                  {item.studentNotes && (
                    <div className="rounded-lg p-3 text-xs border border-black/[0.05] dark:border-white/[0.07] bg-stone-50/70 dark:bg-white/[0.02] text-[#6E6A63] dark:text-[#9E9C96]">
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Suas observações:</strong> {item.studentNotes}
                    </div>
                  )}

                  {item.fileUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-stone-50/80 dark:bg-white/[0.02] px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-2 text-[#6E6A63] dark:text-[#9E9C96] min-w-0">
                        <FileText className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E] shrink-0" />
                        <span className="font-mono truncate">{item.fileName || 'Folha de estágio'}</span>
                        {item.fileSize > 0 && <span className="text-[11px] opacity-75">({fmtSize(item.fileSize)})</span>}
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

                  {isRejected && (
                    <Callout icon={AlertCircle} tone="red">
                      <strong>Motivo da recusa pela Direção:</strong>{' '}
                      {item.reviewNotes || 'Nenhuma justificativa informada.'}
                    </Callout>
                  )}

                  {!isRejected && item.reviewNotes && (
                    <div className="rounded-lg p-3 text-xs border-l-2 border-l-[#B48636] bg-stone-100/80 dark:bg-white/[0.04] text-[#6E6A63] dark:text-[#9E9C96]">
                      <strong className="text-[#1D1B18] dark:text-[#EDEDE8]">Observação da Direção:</strong> {item.reviewNotes}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {requestModalOpen && (
        <StudentInternshipRequestModal
          onClose={() => setRequestModalOpen(false)}
          onSubmit={handleSubmitRequest}
        />
      )}
    </div>
  );
}

function StudentInternshipRequestModal({ onClose, onSubmit }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('pregacao');
  const [location, setLocation] = useState('');
  const [supervisor, setSupervisor] = useState('');
  const [date, setDate] = useState(todayLocalYmd);
  const [durationVal, setDurationVal] = useState('30');
  const [durationUnit, setDurationUnit] = useState('min');
  const [studentNotes, setStudentNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const rawNum = Number(durationVal) || 0;
  const realDurationMinutes = durationUnit === 'min' ? Math.round(rawNum) : Math.round(rawNum * 60);
  const countedHours = Math.round((realDurationMinutes / 60) * 2 * 100) / 100;

  const valid = title.trim() && location.trim() && date && realDurationMinutes > 0;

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
    if (!valid || submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await onSubmit(
        {
          title: title.trim(),
          category,
          location: location.trim(),
          supervisor: supervisor.trim(),
          date,
          realDurationMinutes,
          requestedHours: countedHours,
          studentNotes: studentNotes.trim(),
        },
        selectedFile
      );
      if (res?.success === false) {
        setErrorMsg(res.error || 'Não foi possível enviar a solicitação.');
        setSubmitting(false);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Erro inesperado ao enviar solicitação.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={submitting ? undefined : onClose}
      title="Solicitar Horas de Estágio"
      description="Preencha os dados da atividade ministerial realizada. As horas serão analisadas e homologadas pela Direção Geral (regra 2×)."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button disabled={!valid || submitting} onClick={handleSubmit}>
            {submitting ? 'Enviando solicitação...' : `Enviar Solicitação (${fmtHours(countedHours)})`}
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
          <Field label="Local / Igreja *">
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex.: Igreja Presbiteriana Central — VR"
              required
            />
          </Field>

          <Field label="Supervisor / Pastor Responsável (Opcional)">
            <Input
              value={supervisor}
              onChange={(e) => setSupervisor(e.target.value)}
              placeholder="Ex.: Pr. Marcos Vinícius"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Data de Realização *">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>

          <Field label="Duração Real *">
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

          <Field label="Unidade *">
            <Select value={durationUnit} onChange={(e) => setDurationUnit(e.target.value)}>
              <option value="min">Minutos</option>
              <option value="h">Horas</option>
            </Select>
          </Field>
        </div>

        <div className="rounded-lg border border-[#B48636]/20 bg-[#FAF5EB] dark:border-[#E0A94E]/25 dark:bg-[#1F1C18] px-3.5 py-2.5 text-xs text-[#8C6422] dark:text-[#E0A94E] flex flex-wrap items-center justify-between gap-2">
          <span>Prévia da regra de estágio do SETA (2×):</span>
          <strong className="font-mono">
            Real: {realDurationMinutes > 0 ? formatRealDuration(realDurationMinutes) : '0 min'} → Contabilizado (2×): {fmtHours(countedHours)}
          </strong>
        </div>

        <Field label="Observações do Aluno (Opcional)">
          <Textarea
            rows={2}
            value={studentNotes}
            onChange={(e) => setStudentNotes(e.target.value)}
            placeholder="Descreva brevemente a atividade ou informe se entregará a folha física na secretaria."
          />
        </Field>

        <Field
          label="Folha de estágio assinada (Opcional — pode entregar em papel depois na secretaria)"
          hint="Formatos aceitos: PDF, PNG, JPG, JPEG ou WEBP (máximo 15 MB)."
        >
          <div className="space-y-2">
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
                disabled={submitting}
              >
                <Upload className="h-3.5 w-3.5" /> {selectedFile ? 'Trocar arquivo' : 'Anexar folha (opcional)'}
              </Button>
              {selectedFile && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-stone-50 dark:bg-white/[0.03] px-2.5 py-1 text-xs">
                  <FileText className="h-3.5 w-3.5 text-[#9E6C1B] dark:text-[#E0A94E]" />
                  <span className="font-mono truncate max-w-[220px]">{selectedFile.name}</span>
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
