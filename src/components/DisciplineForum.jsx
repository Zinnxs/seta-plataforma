import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MessageSquare, Pin, PinOff, Plus, Send, Trash2 } from 'lucide-react';
import { fmtDateTime } from '../lib/format';
import { useStore } from '../lib/store';
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, Textarea } from './ui';

function roleBadge(role) {
  if (role === 'admin') return <Badge tone="brand">Direção</Badge>;
  if (role === 'professor') return <Badge tone="blue">Professor</Badge>;
  return <Badge tone="neutral">Aluno</Badge>;
}

/**
 * Fórum por disciplina.
 * Alunos, o professor da matéria e a Direção podem criar tópicos e responder.
 * O professor da matéria e a Direção podem fixar/desafixar e moderar postagens.
 */
export function DisciplineForum({ discipline }) {
  const {
    data,
    session,
    currentUser,
    addForumTopic,
    addForumReply,
    togglePinForumTopic,
    deleteForumTopic,
    deleteForumReply,
    canModerateDiscipline,
  } = useStore();

  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [expandedIds, setExpandedIds] = useState({});
  const [replyDrafts, setReplyDrafts] = useState({});

  const disciplineId = discipline?.id;

  const topics = useMemo(() => {
    if (!disciplineId) return [];
    return (data.forumTopics || [])
      .filter((t) => t.disciplineId === disciplineId)
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) {
          return a.pinned ? -1 : 1;
        }
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [data.forumTopics, disciplineId]);

  if (!discipline) {
    return (
      <Card>
        <EmptyState
          icon={MessageSquare}
          title="Nenhuma disciplina selecionada"
          text="Selecione uma matéria para acompanhar ou criar discussões no fórum."
        />
      </Card>
    );
  }

  const isModerator = canModerateDiscipline(discipline.id);
  const canPost = Boolean(currentUser && session && ['aluno', 'professor', 'admin'].includes(session.role));

  const handleCreateTopic = (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const created = addForumTopic(discipline.id, { title, content });
    if (created) {
      setTitle('');
      setContent('');
      setComposerOpen(false);
      setExpandedIds((prev) => ({ ...prev, [created.id]: true }));
    }
  };

  const toggleExpanded = (topicId) => {
    setExpandedIds((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  };

  const handleReplySubmit = (e, topicId) => {
    e.preventDefault();
    const draft = replyDrafts[topicId] || '';
    if (!draft.trim()) return;
    const created = addForumReply(topicId, draft);
    if (created) {
      setReplyDrafts((prev) => ({ ...prev, [topicId]: '' }));
      setExpandedIds((prev) => ({ ...prev, [topicId]: true }));
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra superior do fórum */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
            Fórum da Disciplina · {discipline.code}
          </h2>
          <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
            {topics.length} {topics.length === 1 ? 'tópico publicado' : 'tópicos publicados'} · Espaço para dúvidas, debates e avisos da turma.
          </p>
        </div>

        {canPost && (
          <Button
            variant={composerOpen ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => setComposerOpen((v) => !v)}
          >
            <Plus className="h-4 w-4" />
            {composerOpen ? 'Fechar formulário' : 'Novo tópico'}
          </Button>
        )}
      </div>

      {/* Formulário de criação de tópico */}
      {canPost && composerOpen && (
        <Card className="p-5">
          <form onSubmit={handleCreateTopic} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
                Criar novo tópico em {discipline.name}
              </h3>
            </div>

            <Field label="Título do tópico *">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Dúvida sobre a bibliografia da Unidade 2"
                required
              />
            </Field>

            <Field label="Mensagem *">
              <Textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Escreva sua dúvida, reflexão ou orientação para os colegas e docente..."
                required
              />
            </Field>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setComposerOpen(false);
                  setTitle('');
                  setContent('');
                }}
              >
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={!title.trim() || !content.trim()}>
                <Send className="h-3.5 w-3.5" />
                Publicar tópico
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Lista de tópicos */}
      {topics.length === 0 ? (
        <Card>
          <EmptyState
            icon={MessageSquare}
            title="Nenhum tópico iniciado ainda"
            text="Seja o primeiro a abrir uma discussão, tirar uma dúvida ou publicar uma orientação sobre esta matéria."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {topics.map((topic) => {
            const replies = Array.isArray(topic.replies) ? topic.replies : [];
            const isExpanded = Boolean(expandedIds[topic.id]);
            const canDeleteTopic = topic.authorId === currentUser?.id || isModerator;
            const draft = replyDrafts[topic.id] || '';

            return (
              <Card
                key={topic.id}
                className={
                  topic.pinned
                    ? 'border-[#B48636]/30 bg-[#FAF5EB]/25 p-5 dark:border-[#E0A94E]/30 dark:bg-[#1F1C18]/40'
                    : 'p-5'
                }
              >
                <div className="space-y-3">
                  {/* Cabeçalho do tópico */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <Avatar name={topic.authorName} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {topic.pinned && (
                            <Badge tone="amber">
                              <Pin className="h-3 w-3" /> Fixado
                            </Badge>
                          )}
                          <span className="text-sm font-medium text-[#1D1B18] dark:text-[#EDEDE8]">
                            {topic.authorName}
                          </span>
                          {roleBadge(topic.authorRole)}
                          <span className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                            {fmtDateTime(topic.createdAt)}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
                          {topic.title}
                        </h3>
                      </div>
                    </div>

                    {/* Ações de moderação e autoria */}
                    <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                      {isModerator && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => togglePinForumTopic(topic.id)}
                          title={topic.pinned ? 'Desafixar tópico' : 'Fixar tópico'}
                        >
                          {topic.pinned ? (
                            <>
                              <PinOff className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Desafixar</span>
                            </>
                          ) : (
                            <>
                              <Pin className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Fixar</span>
                            </>
                          )}
                        </Button>
                      )}
                      {canDeleteTopic && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/30"
                          onClick={() => {
                            if (window.confirm(`Tem certeza que deseja excluir o tópico "${topic.title}"?`)) {
                              deleteForumTopic(topic.id);
                            }
                          }}
                          title="Excluir tópico"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Conteúdo do tópico */}
                  <p className="text-sm leading-relaxed text-[#1D1B18]/90 whitespace-pre-line dark:text-[#EDEDE8]/90">
                    {topic.content}
                  </p>

                  {/* Rodapé e controle de expansão */}
                  <div className="flex items-center justify-between border-t border-black/[0.05] pt-3 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(topic.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#8C6422] hover:underline dark:text-[#E0A94E]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>
                        {replies.length} {replies.length === 1 ? 'resposta' : 'respostas'}
                      </span>
                      {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>

                    <Button variant="secondary" size="sm" onClick={() => toggleExpanded(topic.id)}>
                      {isExpanded ? 'Ocultar discussão' : 'Responder / Ver thread'}
                    </Button>
                  </div>

                  {/* Thread de respostas e compositor */}
                  {isExpanded && (
                    <div className="space-y-3 border-t border-black/[0.05] pt-3 dark:border-white/[0.06]">
                      {replies.length === 0 ? (
                        <p className="text-xs text-[#6E6A63] dark:text-[#9E9C96]">
                          Nenhuma resposta ainda. Envie a primeira contribuição abaixo.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {replies.map((reply) => {
                            const canDeleteReply = reply.authorId === currentUser?.id || isModerator;
                            return (
                              <div
                                key={reply.id}
                                className="rounded-lg border border-black/[0.05] bg-stone-50/70 p-3.5 dark:border-white/[0.06] dark:bg-white/[0.02]"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Avatar name={reply.authorName} size="sm" />
                                    <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#EDEDE8]">
                                      {reply.authorName}
                                    </span>
                                    {roleBadge(reply.authorRole)}
                                    <span className="text-[11px] text-[#6E6A63] dark:text-[#9E9C96]">
                                      {fmtDateTime(reply.createdAt)}
                                    </span>
                                  </div>

                                  {canDeleteReply && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 px-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/30"
                                      onClick={() => {
                                        if (window.confirm('Tem certeza que deseja excluir esta resposta?')) {
                                          deleteForumReply(topic.id, reply.id);
                                        }
                                      }}
                                      title="Excluir resposta"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                </div>
                                <p className="mt-2 text-xs leading-relaxed text-[#1D1B18]/90 whitespace-pre-line sm:text-sm dark:text-[#EDEDE8]/90">
                                  {reply.content}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {canPost && (
                        <form onSubmit={(e) => handleReplySubmit(e, topic.id)} className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end">
                          <div className="flex-1">
                            <Textarea
                              rows={2}
                              value={draft}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [topic.id]: e.target.value }))
                              }
                              placeholder="Escreva sua resposta neste tópico..."
                            />
                          </div>
                          <Button type="submit" size="sm" disabled={!draft.trim()} className="self-end">
                            <Send className="h-3.5 w-3.5" />
                            Responder
                          </Button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
