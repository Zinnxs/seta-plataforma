import { useMemo, useState } from 'react';
import { CalendarDays, Clock, MapPin, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { CALENDAR_CATEGORIES, calendarCategoryLabel } from '../../data/seed';
import { fmtDate } from '../../lib/format';
import { useStore } from '../../lib/store';
import { CalendarView } from '../../components/CalendarView';
import {
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '../../components/ui';

const CATEGORY_TONES = {
  semestre: 'blue',
  feriado: 'green',
  provas: 'red',
  evento: 'brand',
  administrativo: 'neutral',
};

const AUDIENCE_LABELS = {
  todos: 'Todos (Alunos e Professores)',
  alunos: 'Somente Alunos',
  professores: 'Somente Professores',
};

function todayYmdLocal() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AdminCalendarView() {
  const { data, addCalendarEvent, updateCalendarEvent, deleteCalendarEvent } = useStore();
  const [tab, setTab] = useState('gestao');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);

  const events = useMemo(() => {
    return [...(data.calendarEvents || [])].sort((a, b) => {
      const byDate = (a.date || '').localeCompare(b.date || '');
      if (byDate !== 0) return byDate;
      return (a.title || '').localeCompare(b.title || '');
    });
  }, [data.calendarEvents]);

  return (
    <>
      <PageHeader
        title="Calendário Semestral"
        subtitle="Cadastre eventos institucionais (início/fim de semestre, feriados, provas e cultos). O calendário mescla automaticamente trabalhos e aulas."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Novo Evento
          </Button>
        }
      />

      <div className="mb-6">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'gestao', label: 'Gestão de Eventos', count: events.length },
            { id: 'visualizacao', label: 'Visualização Mensal' },
          ]}
        />
      </div>

      {tab === 'visualizacao' ? (
        <CalendarView role="admin" />
      ) : events.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="Nenhum evento institucional cadastrado"
            text="Clique em '+ Novo Evento' para registrar início de semestre, feriados, semana de provas, cultos ou datas administrativas."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => {
            const hasRange = ev.endDate && ev.endDate > ev.date;
            return (
              <Card key={ev.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={CATEGORY_TONES[ev.category] || 'neutral'}>
                        {calendarCategoryLabel(ev.category)}
                      </Badge>
                      <Badge tone="neutral">
                        <Users className="h-3 w-3" />
                        {AUDIENCE_LABELS[ev.targetAudience] || AUDIENCE_LABELS.todos}
                      </Badge>
                      <span className="text-xs font-medium text-[#6E6A63] dark:text-[#9E9C96]">
                        {hasRange ? `${fmtDate(ev.date)} até ${fmtDate(ev.endDate)}` : fmtDate(ev.date, { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                      {ev.time && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                          <Clock className="h-3 w-3" /> {ev.time}
                        </span>
                      )}
                      {ev.location && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                          <MapPin className="h-3 w-3" /> {ev.location}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">{ev.title}</h3>

                    {ev.description && (
                      <p className="text-sm leading-relaxed text-[#6E6A63] whitespace-pre-line dark:text-[#9E9C96]">
                        {ev.description}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                    <Button variant="secondary" size="sm" onClick={() => setEditing(ev)} title="Editar evento">
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30"
                      onClick={() => {
                        if (window.confirm(`Tem certeza que deseja excluir o evento "${ev.title}"?`)) {
                          deleteCalendarEvent(ev.id);
                        }
                      }}
                      title="Excluir evento"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {(creating || editing) && (
        <CalendarEventModal
          event={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSave={(payload) => {
            if (editing) {
              updateCalendarEvent({ ...editing, ...payload });
            } else {
              addCalendarEvent(payload);
            }
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function CalendarEventModal({ event, onClose, onSave }) {
  const isEditing = Boolean(event);
  const [form, setForm] = useState(() => ({
    title: event?.title || '',
    category: event?.category || 'evento',
    date: event?.date || todayYmdLocal(),
    endDate: event?.endDate || '',
    time: event?.time || '',
    location: event?.location || '',
    targetAudience: event?.targetAudience || 'todos',
    description: event?.description || '',
  }));
  const [error, setError] = useState('');

  const set = (k) => (e) => {
    setError('');
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const invalidEndDate = Boolean(form.endDate && form.date && form.endDate < form.date);
  const valid = Boolean(form.title.trim() && form.date && !invalidEndDate);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Informe o título do evento.');
      return;
    }
    if (!form.date) {
      setError('Informe a data inicial do evento.');
      return;
    }
    if (form.endDate && form.endDate < form.date) {
      setError('A data final não pode ser anterior à data inicial.');
      return;
    }
    onSave({
      title: form.title.trim(),
      category: form.category,
      date: form.date,
      endDate: form.endDate || '',
      time: form.time.trim(),
      location: form.location.trim(),
      targetAudience: form.targetAudience,
      description: form.description.trim(),
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEditing ? 'Editar Evento do Calendário' : 'Novo Evento no Calendário'}
      description="Este evento ficará visível na grade mensal e na programação dos públicos selecionados."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="calendar-event-form" disabled={!valid}>
            {isEditing ? 'Salvar alterações' : 'Publicar evento'}
          </Button>
        </>
      }
    >
      <form id="calendar-event-form" onSubmit={handleSubmit} className="space-y-4">
        {(error || invalidEndDate) && (
          <Callout tone="red">
            {error || 'A data final não pode ser anterior à data inicial.'}
          </Callout>
        )}

        <Field label="Título do evento *">
          <Input
            value={form.title}
            onChange={set('title')}
            placeholder="Ex.: Semana de Provas Finais — 2026.2"
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoria">
            <Select value={form.category} onChange={set('category')}>
              {CALENDAR_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Público-alvo">
            <Select value={form.targetAudience} onChange={set('targetAudience')}>
              <option value="todos">Todos (Alunos e Professores)</option>
              <option value="alunos">Somente Alunos</option>
              <option value="professores">Somente Professores</option>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Data inicial *">
            <Input type="date" value={form.date} onChange={set('date')} required />
          </Field>

          <Field label="Data final (opcional)" hint="Use para feriados prolongados ou semanas temáticas.">
            <Input
              type="date"
              value={form.endDate}
              min={form.date || undefined}
              onChange={set('endDate')}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Horário (opcional)">
            <Input value={form.time} onChange={set('time')} placeholder="Ex.: 19h30" />
          </Field>

          <Field label="Local / Canal (opcional)">
            <Input value={form.location} onChange={set('location')} placeholder="Ex.: Auditório / Google Meet" />
          </Field>
        </div>

        <Field label="Descrição / Orientações (opcional)">
          <Textarea
            rows={3}
            value={form.description}
            onChange={set('description')}
            placeholder="Detalhes importantes sobre o evento, horários ou orientações acadêmicas..."
          />
        </Field>
      </form>
    </Modal>
  );
}
