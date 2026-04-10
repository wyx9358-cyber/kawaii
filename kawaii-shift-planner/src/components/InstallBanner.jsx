import { Download, X } from 'lucide-react';

export default function InstallBanner({ canInstall, onInstall, onClose, theme }) {
  if (!canInstall) return null;
  return (
    <div className="install-banner" style={{ background: theme.surface, borderColor: theme.border }}>
      <div>
        <div className="install-title">Install on your phone</div>
        <div className="muted small">Add this app to your home screen for a native-app feel and offline support.</div>
      </div>
      <div className="install-actions">
        <button className="btn btn-primary" onClick={onInstall} style={{ background: theme.accent }}>
          <Download size={16} /> Install
        </button>
        <button className="icon-btn" onClick={onClose} aria-label="Close install banner">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
