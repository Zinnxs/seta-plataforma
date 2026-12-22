import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, RotateCcw, Users } from 'lucide-react';
import { CALENDAR_CATEGORIES, calendarCategoryLabel } from '../data/seed';
import { fmtDate, fmtDateLong } from '../lib/format';
import { useStore } from '../lib/store';
import { Badge, Button, Card, EmptyState, cn } from './ui';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const ALL_CALENDAR_FILTERS = [
  { id: 'todas', label: 'Todas', tone: 'neutral' },
  ...CALENDAR_CATEGORIES,
  { id: 'entrega_trabalho', label: 'Entrega de Trabalho', tone: 'amber' },
  { id: 'aula', label: 'Aula / Material', tone: 'brand' },
];

const CATEGORY_TONES = {
  semestre: 'blue',
  feriado: 'green',
  provas: 'red',
  evento: 'brand',
  administrativo: 'neutral',
  entrega_trabalho: 'amber',
  aula: 'brand',
};

const PILL_CLASSES = {
  semestre: 'bg-sky-50 text-sky-800 border-sky-600/15 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-500/20',
  feriado: 'bg-emerald-50 text-emerald-800 border-emerald-600/15 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/20',
  provas: 'bg-rose-50 text-rose-800 border-rose-600/15 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-500/20',
  evento: 'bg-[#FAF5EB] text-[#8C6422] border-[#B48636]/20 dark:bg-[#282218] dark:text-[#E0A94E] dark:border-[#E0A94E]/25',
  administrativo: 'bg-stone-100 text-stone-700 border-black/[0.06] dark:bg-white/[0.07] dark:text-stone-300 dark:border-white/[0.1]',
  entrega_trabalho: 'bg-amber-50 text-amber-800 border-amber-600/20 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-500/25',
  aula: 'bg-[#F4ECE1] text-[#7A551E] border-[#B48636]/20 dark:bg-[#231F18] dark:text-[#E0A94E] dark:border-[#E0A94E]/20',
};

const DOT_CLASSES = {
  semestre: 'bg-sky-500',
  feriado: 'bg-emerald-500',
  provas: 'bg-rose-500',
  evento: 'bg-[#B48636] dark:bg-[#E0A94E]',
  administrativo: 'bg-stone-400',
  entrega_trabalho: 'bg-amber-500',
  aula: 'bg-[#8C6422] dark:bg-[#E0A94E]',
};

const pad2 = (n) => String(n).padStart(2, '0');

function formatYmd(year, monthIndex, day) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function normalizeYmd(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : '';
}

function getTodayParts() {
  const now = new Date();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const day = now.getDate();
  return { year, monthIndex, day, ymd: formatYmd(year, monthIndex, day) };
}

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function firstWeekdayOfMonth(year, monthIndex) {
  return new Date(year, monthIndex, 1).getDay();
}

function audienceLabel(audience) {
  if (audience === 'alunos') return 'Somente Alunos';
  if (audience === 'professores') return 'Somente Professores';
  return 'Toda a Comunidade';
}

function categoryDisplayLabel(category) {
  if (category === 'entrega_trabalho') return 'Entrega de Trabalho';
  if (category === 'aula') return 'Aula / Material';
  return calendarCategoryLabel(category);
}

/**
 * Calendário Semestral compartilhado (Aluno, Professor e Direção).
 * Mescla eventos institucionais, datas de entrega de trabalhos e datas de aulas.
 */
export function CalendarView({ role = 'aluno', professorDisciplineIds = [] }) {
  const { data } = useStore();
  const today = useMemo(() => getTodayParts(), []);
  const [viewYear, setViewYear] = useState(today.year);
  const [viewMonth, setViewMonth] = useState(today.monthIndex);
  const [categoryFilter, setCategoryFilter] = useState('todas');
  const [selectedDay, setSelectedDay] = useState(null);

  const disciplinesById = useMemo(() => {
    const map = new Map();
    (data.disciplines || []).forEach((d) => {
      if (d?.id) map.set(d.id, d);
    });
    return map;
  }, [data.disciplines]);

  const profDiscSet = useMemo(() => new Set(professorDisciplineIds || []), [professorDisciplineIds]);

  const mergedItems = useMemo(() => {
    const items = [];

    // 1. Eventos institucionais cadastrados pela Direção
    (data.calendarEvents || []).forEach((ev) => {
      const startDate = normalizeYmd(ev?.date);
      if (!startDate) return;
      const audience = ev.targetAudience || 'todos';
      if (role === 'aluno' && audience !== 'todos' && audience !== 'alunos') return;
      if (role === 'professor' && audience !== 'todos' && audience !== 'professores') return;

      const parsedEnd = normalizeYmd(ev.endDate);
      const endDate = parsedEnd && parsedEnd >= startDate ? parsedEnd : startDate;

      items.push({
        id: ev.id,
        source: 'institutional',
        category: ev.category || 'evento',
        title: ev.title || 'Evento institucional',
        date: startDate,
        endDate,
        time: ev.time || '',
        location: ev.location || '',
        description: ev.description || '',
        targetAudience: audience,
        contextLabel: audienceLabel(audience),
      });
    });

    // 2. Datas de entrega de trabalhos (dueDate)
    (data.assignments || []).forEach((a) => {
      const dueDate = normalizeYmd(a?.dueDate);
      if (!dueDate) return;
      if (role === 'professor' && !profDiscSet.has(a.disciplineId)) return;

      const disc = disciplinesById.get(a.disciplineId);
      items.push({
        id: `assign-${a.id}`,
        source: 'assignment',
        category: 'entrega_trabalho',
        title: a.title || 'Trabalho acadêmico',
        date: dueDate,
        endDate: dueDate,
        time: '',
        location: '',
        description: a.description || '',
        contextLabel: disc ? `${disc.code} · ${disc.name}` : 'Entrega de trabalho',
      });
    });

    // 3. Datas de aulas e materiais (date)
    (data.lessons || []).forEach((l) => {
      const lessonDate = normalizeYmd(l?.date);
      if (!lessonDate) return;
      if (role === 'professor' && !profDiscSet.has(l.disciplineId)) return;

      const disc = disciplinesById.get(l.disciplineId);
      const kindLabel = l.kind === 'ao_vivo' ? 'Aula ao vivo' : l.kind === 'link' ? 'Link / Material' : 'Aula gravada';
      items.push({
        id: `lesson-${l.id}`,
        source: 'lesson',
        category: 'aula',
        title: l.title || 'Aula',
        date: lessonDate,
        endDate: lessonDate,
        time: l.kind === 'ao_vivo' && l.duration ? l.duration : '',
        location: kindLabel,
        description: l.summary || '',
        contextLabel: disc ? `${disc.code} · ${disc.name}` : l.module || 'Aula',
      });
    });

    return items.sort((a, b) => {
      const byDate = a.date.localeCompare(b.date);
      if (byDate !== 0) return byDate;
      const byTime = (a.time || '').localeCompare(b.time || '');
      if (byTime !== 0) return byTime;
      return (a.title || '').localeCompare(b.title || '');
    });
  }, [data.calendarEvents, data.assignments, data.lessons, role, profDiscSet, disciplinesById]);

  const totalDays = daysInMonth(viewYear, viewMonth);
  const startWeekday = firstWeekdayOfMonth(viewYear, viewMonth);
  const monthStartYmd = formatYmd(viewYear, viewMonth, 1);
  const monthEndYmd = formatYmd(viewYear, viewMonth, totalDays);

  const monthItems = useMemo(
    () => mergedItems.filter((item) => item.date <= monthEndYmd && item.endDate >= monthStartYmd),
    [mergedItems, monthStartYmd, monthEndYmd]
  );

  const filteredMonthItems = useMemo(
    () => (categoryFilter === 'todas' ? monthItems : monthItems.filter((item) => item.category === categoryFilter)),
    [monthItems, categoryFilter]
  );

  const categoryCounts = useMemo(() => {
    const counts = { todas: monthItems.length };
    monthItems.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return counts;
  }, [monthItems]);

  const cells = useMemo(() => {
    const list = [];
    for (let i = 0; i < startWeekday; i += 1) {
      list.push(null);
    }
    for (let day = 1; day <= totalDays; day += 1) {
      const ymd = formatYmd(viewYear, viewMonth, day);
      const dayEvents = filteredMonthItems.filter((item) => item.date <= ymd && ymd <= item.endDate);
      list.push({ day, ymd, events: dayEvents });
    }
    while (list.length % 7 !== 0) {
      list.push(null);
    }
    return list;
  }, [startWeekday, totalDays, viewYear, viewMonth, filteredMonthItems]);

  const visibleListItems = useMemo(() => {
    if (!selectedDay) return filteredMonthItems;
    return filteredMonthItems.filter((item) => item.date <= selectedDay && selectedDay <= item.endDate);
  }, [filteredMonthItems, selectedDay]);

  const goPrevMonth = () => {
    setSelectedDay(null);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setSelectedDay(null);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(today.year);
    setViewMonth(today.monthIndex);
    setSelectedDay(null);
  };

  return (
    <div className="space-y-6">
      {/* Filtros por categoria */}
      <div className="flex flex-wrap gap-2">
        {ALL_CALENDAR_FILTERS.map((cat) => {
          const active = categoryFilter === cat.id;
          const count = categoryCounts[cat.id] || 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'border-[#B48636] bg-[#FAF5EB] text-[#8C6422] dark:border-[#E0A94E] dark:bg-[#282218] dark:text-[#E0A94E]'
                  : 'border-black/[0.08] bg-white text-[#6E6A63] hover:bg-stone-50 hover:text-[#1D1B18] dark:border-white/[0.08] dark:bg-[#1B1C22] dark:text-[#9E9C96] dark:hover:bg-white/[0.04] dark:hover:text-[#EDEDE8]'
              )}
            >
              {cat.id !== 'todas' && (
                <span className={cn('h-2 w-2 rounded-full', DOT_CLASSES[cat.id] || 'bg-stone-400')} />
              )}
              <span>{cat.label}</span>
              <span className="tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Grade mensal */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-black/[0.06] px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08]">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
              {MONTH_NAMES[viewMonth]} de {viewYear}
            </h2>
            <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
              Clique em um dia na grade para filtrar a lista de eventos abaixo.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={goPrevMonth} aria-label="Mês anterior">
              <ChevronLeft className="h-4 w-4" />
              <span>Anterior</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={goToday}>
              Hoje
            </Button>
            <Button variant="secondary" size="sm" onClick={goNextMonth} aria-label="Próximo mês">
              <span>Próximo</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-black/[0.06] bg-stone-50/80 dark:border-white/[0.08] dark:bg-white/[0.02]">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#6E6A63] dark:text-[#9E9C96]"
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-black/[0.05] dark:divide-white/[0.06]">
          {cells.map((cell, idx) => {
            if (!cell) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[72px] bg-stone-50/40 sm:min-h-[104px] dark:bg-white/[0.01]"
                />
              );
            }
            const isToday = cell.ymd === today.ymd;
            const isSelected = cell.ymd === selectedDay;
            const hasEvents = cell.events.length > 0;

            return (
              <button
                key={cell.ymd}
                type="button"
                onClick={() => setSelectedDay((prev) => (prev === cell.ymd ? null : cell.ymd))}
                className={cn(
                  'group flex min-h-[72px] cursor-pointer flex-col items-stretch justify-start p-1.5 text-left transition-colors sm:min-h-[104px] sm:p-2',
                  isSelected
                    ? 'bg-[#FAF5EB]/90 ring-2 ring-inset ring-[#B48636] dark:bg-[#282218]/80 dark:ring-[#E0A94E]'
                    : 'hover:bg-stone-50 dark:hover:bg-white/[0.03]'
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums',
                      isToday
                        ? 'bg-[#B48636] font-semibold text-white dark:bg-[#E0A94E] dark:text-[#131417]'
                        : 'text-[#1D1B18] dark:text-[#EDEDE8]'
                    )}
                  >
                    {cell.day}
                  </span>
                  {hasEvents && (
                    <span className="text-[10px] font-medium tabular-nums text-[#6E6A63] sm:hidden dark:text-[#9E9C96]">
                      {cell.events.length}
                    </span>
                  )}
                </div>

                {/* Pontos em telas muito pequenas */}
                {hasEvents && (
                  <div className="mt-1.5 flex flex-wrap gap-1 sm:hidden">
                    {cell.events.slice(0, 4).map((ev) => (
                      <span
                        key={`${cell.ymd}-${ev.id}-dot`}
                        className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[ev.category] || 'bg-stone-400')}
                      />
                    ))}
                  </div>
                )}

                {/* Pills detalhados em telas >= sm */}
                <div className="mt-1.5 hidden w-full space-y-1 sm:block">
                  {cell.events.slice(0, 2).map((ev) => (
                    <div
                      key={`${cell.ymd}-${ev.id}`}
                      title={`${categoryDisplayLabel(ev.category)}: ${ev.title}`}
                      className={cn(
                        'truncate rounded border px-1.5 py-0.5 text-[10px] font-medium leading-tight',
                        PILL_CLASSES[ev.category] || PILL_CLASSES.administrativo
                      )}
                    >
                      {ev.title}
                    </div>
                  ))}
                  {cell.events.length > 2 && (
                    <p className="px-1 text-[10px] font-medium text-[#6E6A63] dark:text-[#9E9C96]">
                      +{cell.events.length - 2} mais
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Lista cronológica do mês ou do dia selecionado */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
              {selectedDay ? `Eventos em ${fmtDateLong(selectedDay)}` : `Programação de ${MONTH_NAMES[viewMonth]} de ${viewYear}`}
            </h3>
            <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
              {visibleListItems.length} {visibleListItems.length === 1 ? 'registro encontrado' : 'registros encontrados'}
            </p>
          </div>
          {selectedDay && (
            <Button variant="secondary" size="sm" onClick={() => setSelectedDay(null)}>
              <RotateCcw className="h-3.5 w-3.5" />
              Mostrar mês completo
            </Button>
          )}
        </div>

        {visibleListItems.length === 0 ? (
          <Card>
            <EmptyState
              icon={CalendarDays}
              title={selectedDay ? 'Nenhum evento neste dia' : 'Nenhum evento neste mês'}
              text={
                selectedDay
                  ? 'Não há atividades ou prazos registrados para a data selecionada com o filtro atual.'
                  : 'Não há eventos institucionais, entregas de trabalhos ou aulas registradas para este mês.'
              }
            />
          </Card>
        ) : (
          <Card className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {visibleListItems.map((item) => {
              const isMultiDay = item.endDate && item.endDate > item.date;
              return (
                <div key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={CATEGORY_TONES[item.category] || 'neutral'}>
                        {categoryDisplayLabel(item.category)}
                      </Badge>
                      <span className="text-xs font-medium text-[#6E6A63] dark:text-[#9E9C96]">
                        {isMultiDay
                          ? `${fmtDate(item.date)} até ${fmtDate(item.endDate)}`
                          : fmtDate(item.date, { day: '2-digit', month: 'short', weekday: 'short' })}
                      </span>
                      {item.time && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                          <Clock className="h-3 w-3" /> {item.time}
                        </span>
                      )}
                      {item.location && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                          <MapPin className="h-3 w-3" /> {item.location}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">{item.title}</p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3 opacity-75" />
                        {item.contextLabel}
                      </span>
                    </div>

                    {item.description && (
                      <p className="text-xs leading-relaxed text-[#6E6A63] whitespace-pre-line dark:text-[#9E9C96]">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </div>
    </div>
  );
}
