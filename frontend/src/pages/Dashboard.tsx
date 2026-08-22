import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { brainsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Brain } from '../types';

function NewBrainModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (b: Brain) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await brainsApi.create({ name: name.trim(), description: description.trim() || undefined });
      onCreated(res.data);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create Brain');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2 className="modal-title">New Brain</h2>
        {error && <div className="error-banner">{error}</div>}
        <form className="modal-form" onSubmit={handleSubmit} id="new-brain-form">
          <div className="form-group">
            <label className="form-label" htmlFor="brain-name">Name</label>
            <input
              id="brain-name"
              type="text"
              className="input"
              placeholder="e.g. Web Development"
              value={name}
              onChange={e => setName(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="brain-desc">Description <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>(optional)</span></label>
            <input
              id="brain-desc"
              type="text"
              className="input"
              placeholder="What is this Brain about?"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} id="cancel-brain">Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading || !name.trim()} id="create-brain-submit">
              {loading ? <><span className="spinner" style={{ width: 12, height: 12 }} /> Creating...</> : 'Create Brain'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [brains, setBrains] = useState<Brain[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    brainsApi.list().then(res => setBrains(res.data)).finally(() => setLoading(false));
  }, []);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('Delete this Brain and all its sources?')) return;
    await brainsApi.delete(id);
    setBrains(b => b.filter(br => br.id !== id));
  };

  return (
    <div className="page">
      <nav className="navbar">
        <div className="navbar-logo">
          <img src="/logo.png" alt="TooBrain" />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user?.name}</span>
          <button id="logout-btn" className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/login'); }}>
            Logout
          </button>
        </div>
      </nav>

      <div className="page-content">
        <div className="page-header">
          <h1 className="page-title">My Brains</h1>
          <button id="new-brain-btn" className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
            + New Brain
          </button>
        </div>

        {loading ? (
          <div className="loading-page" style={{ justifyContent: 'flex-start', paddingTop: 40 }}>
            <div className="spinner" /><span>Loading Brains...</span>
          </div>
        ) : brains.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">??</div>
            <p className="empty-state-text">No Brains yet. Create your first one to get started.</p>
            <button className="btn btn-primary" onClick={() => setShowModal(true)} id="create-first-brain">
              + Create a Brain
            </button>
          </div>
        ) : (
          <div className="brains-grid">
            {brains.map(brain => (
              <a
                key={brain.id}
                className="brain-card"
                href={`/brain/${brain.id}`}
                onClick={e => { e.preventDefault(); navigate(`/brain/${brain.id}`); }}
                id={`brain-card-${brain.id}`}
              >
                <div className="brain-card-name">{brain.name}</div>
                {brain.description && (
                  <div className="brain-card-desc">{brain.description}</div>
                )}
                <div className="brain-card-footer">
                  <span className="brain-card-meta">
                    {brain._count?.sources ?? 0} source{(brain._count?.sources ?? 0) !== 1 ? 's' : ''}
                  </span>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={e => handleDelete(e, brain.id)}
                    id={`delete-brain-${brain.id}`}
                    style={{ fontSize: 11 }}
                  >
                    Delete
                  </button>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <NewBrainModal
          onClose={() => setShowModal(false)}
          onCreated={(b) => setBrains(prev => [b, ...prev])}
        />
      )}
    </div>
  );
}
