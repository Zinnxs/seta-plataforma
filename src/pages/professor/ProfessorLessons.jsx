import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useStore } from '../../lib/store';
import { LessonList } from '../../components/LessonList';
import { Button, DisciplineSelect, EmptyState, Field, Input, Modal, PageHeader, Tabs, Textarea } from '../../components/ui';

function normalizeExternalUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  const withProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function ProfessorLessons({ discipline, disciplines, onChangeDiscipline }) {
  const { data, addLesson, updateLesson, deleteLesson } = useStore();
  const [creating, setCreating] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);

  if (!discipline) {
    return (
      <>
        <PageHeader title="Aulas e materiais" subtitle="Seminário Teológico Aliança" />
        <EmptyState
          title="Nenhuma disciplina encontrada"
          text="Você ainda não possui matérias vinculadas ao seu perfil de docente para este período."
        />
      </>
    );
  }

  const lessons = (data.lessons || []).filter((l) => l.disciplineId === discipline.id);

  return (
    <>
      <PageHeader
        title="Aulas e materiais"
        subtitle="Publique, edite e gerencie aulas gravadas, links de aulas ao vivo e apostilas."
        actions={
          <>
            <DisciplineSelect disciplines={disciplines} value={discipline.id} onChange={onChangeDiscipline} />
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Nova aula
            </Button>
          </>
        }
      />

      <LessonList
        lessons={lessons}
        onEdit={(l) => setEditingLesson(l)}
        onDelete={(id) => deleteLesson(id)}
      />

      {(creating || editingLesson) && (
        <LessonFormModal
          discipline={discipline}
          lesson={editingLesson}
          modules={[...new Set(lessons.map((l) => l.module))]}
          onClose={() => {
            setCreating(false);
            setEditingLesson(null);
          }}
          onSave={(l) => {
            if (editingLesson) {
              updateLesson(l);
            } else {
              addLesson(l);
            }
            setCreating(false);
            setEditingLesson(null);
          }}
        />
      )}
    </>
  );
}

function todayYmdLocal() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function LessonFormModal({ discipline, lesson, modules, onClose, onSave }) {
  const isEditing = Boolean(lesson);
  const [kind, setKind] = useState(lesson?.kind || 'gravada');
  const [form, setForm] = useState(() => ({
    module: lesson?.module ?? (modules[modules.length - 1] ?? 'Módulo 1'),
    title: lesson?.title ?? '',
    date: lesson?.date ?? todayYmdLocal(),
    duration: lesson?.duration ?? '',
    url: lesson?.url ?? '',
    summary: lesson?.summary ?? '',
    materials: lesson?.materials
      ? lesson.materials.map((m) => (typeof m === 'string' ? m : m.name)).join('\n')
      : '',
  }));

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const normalizedUrl = kind === 'link' ? normalizeExternalUrl(form.url) : null;
  const showUrlError = kind === 'link' && Boolean(form.url.trim()) && !normalizedUrl;
  const valid = Boolean(form.title.trim() && form.date && (kind !== 'link' || normalizedUrl));

  return (
    <Modal
      open
      onClose={onClose}
      title={isEditing ? 'Editar conteúdo' : 'Novo conteúdo'}
      description={`${discipline.code} · ${discipline.name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!valid}
            onClick={() =>
              onSave({
                id: lesson?.id || `les-${Date.now()}`,
                disciplineId: discipline.id,
                module: form.module.trim() || 'Geral',
                title: form.title.trim(),
                date: form.date,
                duration: form.duration.trim() || (kind === 'ao_vivo' ? '19h30' : kind === 'link' ? 'Link externo' : '—'),
                kind,
                url: kind === 'link' ? normalizedUrl || '' : form.url.trim(),
                summary: form.summary.trim(),
                materials: form.materials
                  .split('\n')
                  .map((m) => m.trim())
                  .filter(Boolean)
                  .map((name) => ({ name })),
              })
            }
          >
            {isEditing ? 'Salvar alterações' : kind === 'link' ? 'Publicar material' : 'Publicar aula'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Tabs
          value={kind}
          onChange={setKind}
          tabs={[
            { id: 'gravada', label: 'Aula gravada' },
            { id: 'ao_vivo', label: 'Aula ao vivo' },
            { id: 'link', label: 'Link / Material' },
          ]}
        />
        <Field label="Módulo">
          <Input value={form.module} onChange={set('module')} list="modules" />
          <datalist id="modules">
            {modules.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Field>
        <Field label={kind === 'link' ? 'Título do material ou referência' : 'Título da aula'}>
          <Input
            value={form.title}
            onChange={set('title')}
            placeholder={kind === 'link' ? 'Ex.: Apostila de Hermenêutica (Google Drive)' : 'Ex.: A justificação pela fé'}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Data">
            <Input type="date" value={form.date} onChange={set('date')} />
          </Field>
          <Field label={kind === 'ao_vivo' ? 'Horário' : kind === 'link' ? 'Fonte / Tipo (opcional)' : 'Duração'}>
            <Input
              value={form.duration}
              onChange={set('duration')}
              placeholder={kind === 'ao_vivo' ? '19h30' : kind === 'link' ? 'Google Drive · PDF' : '1h30'}
            />
          </Field>
        </div>
        <Field
          label={
            kind === 'ao_vivo'
              ? 'Link da sala (Google Meet / Zoom)'
              : kind === 'link'
              ? 'Link do material (Google Drive, PDF, artigo ou referência)'
              : 'Link do vídeo (YouTube não listado / Vimeo)'
          }
          hint={showUrlError ? 'Informe uma URL válida com http:// ou https://' : undefined}
        >
          <Input value={form.url} onChange={set('url')} placeholder="https://" required={kind === 'link'} />
        </Field>
        <Field label="Resumo">
          <Textarea rows={2} value={form.summary} onChange={set('summary')} />
        </Field>
        <Field label="Materiais" hint="Um por linha. Na versão final, os arquivos serão anexados aqui.">
          <Textarea rows={2} value={form.materials} onChange={set('materials')} placeholder="Apostila — Módulo 3.pdf" />
        </Field>
      </div>
    </Modal>
  );
}
