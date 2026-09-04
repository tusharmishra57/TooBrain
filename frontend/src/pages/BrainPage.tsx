import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { brainsApi, sourcesApi, chatApi } from '../api/client';
import type { Brain, Source, SourceType } from '../types';
import { FileText, File, Video, Clock, Loader2, CheckCircle2, XCircle, X, ArrowLeft, Sparkles } from 'lucide-react';

// --- Add Source Modal ----------------------------------------------
function AddSourceModal({
  brainId,
  onClose,
  onAdded,
}: {
  brainId: string;
  onClose: () => void;
  onAdded: (s: Source) => void;
}) {
  const [type, setType] = useState<SourceType>('PDF');
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let res;
      if (type === 'PDF') {
        if (!file) { setError('Please select a PDF file.'); setLoading(false); return; }
        res = await sourcesApi.uploadPdf(brainId, file);
      } else if (type === 'TEXT') {
        if (!name.trim() || !content.trim()) { setError('Name and content are required.'); setLoading(false); return; }
        res = await sourcesApi.addText(brainId, { name: name.trim(), content: content.trim() });
      } else {
        if (!name.trim() || !youtubeUrl.trim()) { setError('Name and YouTube URL are required.'); setLoading(false); return; }
        res = await sourcesApi.addYoutube(brainId, { name: name.trim(), youtubeUrl: youtubeUrl.trim() });
      }
      onAdded(res.data);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to add source');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2 className="modal-title">Add Source</h2>

        <div className="source-type-tabs">
          {(['PDF', 'TEXT', 'YOUTUBE'] as SourceType[]).map(t => (
            <button
              key={t}
              className={`source-type-tab${type === t ? ' active' : ''}`}
              onClick={() => { setType(t); setError(''); }}
              type="button"
              id={`source-tab-${t.toLowerCase()}`}
            >
              {t === 'PDF' ? <><FileText size={16} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> PDF</> : t === 'TEXT' ? <><File size={16} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> Text</> : <><Video size={16} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> YouTube</>}
            </button>
          ))}
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form className="modal-form" onSubmit={handleSubmit} id="add-source-form">
          {type === 'PDF' && (
            <div className="form-group">
              <label className="form-label" htmlFor="source-file">PDF File <span style={{ color: 'var(--text-dim)' }}>(max 10MB)</span></label>
              <input
                id="source-file"
                type="file"
                accept=".pdf"
                className="input"
                style={{ paddingTop: 8 }}
                onChange={e => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
          )}

          {type === 'TEXT' && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="source-name-text">Name</label>
                <input id="source-name-text" type="text" className="input" placeholder="e.g. React Hooks Notes" value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="source-content">Content</label>
                <textarea id="source-content" className="textarea" placeholder="Paste your notes here..." value={content} onChange={e => setContent(e.target.value)} style={{ minHeight: 140 }} />
              </div>
            </>
          )}

          {type === 'YOUTUBE' && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="source-name-yt">Name</label>
                <input id="source-name-yt" type="text" className="input" placeholder="e.g. React Course by Fireship" value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="source-youtube-url">YouTube URL</label>
                <input id="source-youtube-url" type="url" className="input" placeholder="https://youtube.com/watch?v=..." value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} />
              </div>
            </>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} id="cancel-source">Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading} id="add-source-submit">
              {loading ? <><span className="spinner" style={{ width: 12, height: 12 }} /> Adding...</> : 'Add Source'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// --- Status badge --------------------------------------------------
function StatusBadge({ status }: { status: Source['status'] }) {
  const map = {
    PENDING: { label: 'Pending', cls: 'status-pending', Icon: Clock },
    PROCESSING: { label: 'Processing', cls: 'status-processing', Icon: Loader2 },
    COMPLETED: { label: 'Ready', cls: 'status-completed', Icon: CheckCircle2 },
    FAILED: { label: 'Failed', cls: 'status-failed', Icon: XCircle },
  };
  const { label, cls, Icon } = map[status];
  return (
    <span className={`source-status ${cls}`}>
      {status === 'PROCESSING' && <Loader2 size={12} className="spinner" />}
      {status !== 'PROCESSING' && <Icon size={12} />}
      {label}
    </span>
  );
}

// --- Chat ---------------------------------------------------------
interface ChatMessage {
  role: 'user' | 'ai';
  content: string;
}

// --- Main BrainPage -----------------------------------------------
export default function BrainPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [brain, setBrain] = useState<Brain | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddSource, setShowAddSource] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const fetchBrain = useCallback(async () => {
    if (!id) return;
    try {
      const res = await brainsApi.get(id);
      setBrain(res.data);
      setSources(res.data.sources ?? []);
    } catch {
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchBrain(); }, [fetchBrain]);

  // Poll sources while any is PENDING or PROCESSING
  useEffect(() => {
    const hasPending = sources.some(s => s.status === 'PENDING' || s.status === 'PROCESSING');
    if (!hasPending) return;

    const interval = setInterval(async () => {
      if (!id) return;
      const res = await sourcesApi.list(id);
      setSources(res.data);
    }, 4000);
    return () => clearInterval(interval);
  }, [sources, id]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleDeleteSource = async (sourceId: string) => {
    if (!confirm('Remove this source and all its chunks?')) return;
    await sourcesApi.delete(sourceId);
    setSources(prev => prev.filter(s => s.id !== sourceId));
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !id || chatLoading) return;
    const q = question.trim();
    setQuestion('');
    setChatError('');
    setMessages(prev => [...prev, { role: 'user', content: q }]);
    setChatLoading(true);
    try {
      const res = await chatApi.ask(id, q);
      setMessages(prev => [...prev, { role: 'ai', content: res.data.answer }]);
    } catch (err: any) {
      setChatError(err.response?.data?.error || 'Failed to get an answer. Please try again.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAsk(e as unknown as React.FormEvent);
    }
  };

  const typeLabel = (t: SourceType) => ({ PDF: 'PDF', TEXT: 'Text Note', YOUTUBE: 'YouTube' }[t]);

  if (loading) {
    return <div className="loading-page"><div className="spinner" /><span>Loading...</span></div>;
  }

  return (
    <div className="brain-page">
      {/* Header */}
      <div className="brain-header">
        <button className="back-link" onClick={() => navigate('/dashboard')} id="back-to-dashboard" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <ArrowLeft size={16} /> Dashboard
        </button>
        <span style={{ color: 'var(--border-2)' }}>|</span>
        <h1 className="brain-header-title">{brain?.name}</h1>
      </div>

      <div className="brain-page-inner">
        {/* Sources panel */}
        <div className="sources-panel">
          <div className="panel-header">
            <span className="panel-title">Sources</span>
            <button
              id="add-source-btn"
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddSource(true)}
            >
              + Add
            </button>
          </div>

          <div className="sources-list">
            {sources.length === 0 ? (
              <div style={{ padding: '24px 20px', textAlign: 'center', color: 'var(--text-dim)', fontSize: 13 }}>
                No sources yet.<br />Add a PDF, note, or YouTube link.
              </div>
            ) : (
              sources.map(source => (
                <div key={source.id} className="source-item">
                  <div className="source-info">
                    <div className="source-name" title={source.name}>{source.name}</div>
                    <div className="source-type">{typeLabel(source.type)}</div>
                  </div>
                  <StatusBadge status={source.status} />
                  <button
                    className="delete-btn-inline"
                    onClick={() => handleDeleteSource(source.id)}
                    title="Remove source"
                    id={`delete-source-${source.id}`}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat panel */}
        <div className="chat-panel">
          <div className="panel-header" style={{ padding: '16px 24px' }}>
            <span className="panel-title">TooAI</span>
          </div>

          <div className="chat-messages">
            {messages.length === 0 ? (
              <div className="chat-empty">
                <div style={{ color: 'var(--primary)', marginBottom: 8 }}><Sparkles size={32} /></div>
                <div className="chat-empty-title">Ask TooAI anything</div>
                <div className="chat-empty-sub">Questions are answered using this Brain's sources only.</div>
              </div>
            ) : (
              messages.map((msg, i) => (
                <div key={i} className={`chat-message ${msg.role}`}>
                  <span className="chat-sender">{msg.role === 'user' ? 'You' : 'TooAI'}</span>
                  <div className="chat-bubble">{msg.content}</div>
                </div>
              ))
            )}
            {chatLoading && (
              <div className="chat-message ai">
                <span className="chat-sender">TooAI</span>
                <div className="chat-bubble" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="spinner" style={{ width: 14, height: 14 }} />
                  Thinking...
                </div>
              </div>
            )}
            {chatError && (
              <div className="error-banner" style={{ alignSelf: 'stretch' }}>{chatError}</div>
            )}
            <div ref={chatBottomRef} />
          </div>

          <form className="chat-input-area" onSubmit={handleAsk} id="chat-form">
            <textarea
              id="chat-input"
              className="chat-input"
              placeholder="Ask a question… (Enter to send, Shift+Enter for new line)"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={chatLoading}
            />
            <button
              id="chat-send-btn"
              type="submit"
              className="btn btn-primary"
              disabled={!question.trim() || chatLoading}
              style={{ alignSelf: 'flex-end', paddingLeft: 20, paddingRight: 20 }}
            >
              Ask
            </button>
          </form>
        </div>
      </div>

      {showAddSource && (
        <AddSourceModal
          brainId={id!}
          onClose={() => setShowAddSource(false)}
          onAdded={(s) => setSources(prev => [s, ...prev])}
        />
      )}
    </div>
  );
}
