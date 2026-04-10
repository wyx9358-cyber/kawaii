export default function StatCard({ icon: Icon, title, value, sub, theme }) {
  return (
    <section className="card stat-card" style={{ background: theme.surface, borderColor: theme.border }}>
      <div className="stat-copy">
        <div className="muted small">{title}</div>
        <div className="stat-value">{value}</div>
        {sub ? <div className="muted tiny">{sub}</div> : null}
      </div>
      <div className="stat-icon-wrap" style={{ background: theme.secondary, color: theme.accent }}>
        <Icon size={20} />
      </div>
    </section>
  );
}
