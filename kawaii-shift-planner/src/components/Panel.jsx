export default function Panel({ title, subtitle, icon: Icon, theme, actions, children, className = '' }) {
  return (
    <section className={`card panel ${className}`} style={{ background: theme.surface, borderColor: theme.border }}>
      {(title || subtitle || actions) && (
        <header className="panel-header">
          <div>
            <div className="panel-title-row">
              {Icon ? <Icon size={18} /> : null}
              {title ? <h2 className="panel-title">{title}</h2> : null}
            </div>
            {subtitle ? <p className="muted small">{subtitle}</p> : null}
          </div>
          {actions ? <div className="panel-actions">{actions}</div> : null}
        </header>
      )}
      {children}
    </section>
  );
}
