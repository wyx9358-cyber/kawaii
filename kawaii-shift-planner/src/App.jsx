import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  Home,
  Image as ImageIcon,
  ListTodo,
  MapPin,
  Moon,
  PencilLine,
  PiggyBank,
  Plus,
  Settings,
  Sparkles,
  Sun,
  TimerReset,
  Trash2,
  Upload,
  Wallet,
  Wand2,
  Trophy,
  Target,
  X,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import StatCard from './components/StatCard.jsx';
import Panel from './components/Panel.jsx';
import InstallBanner from './components/InstallBanner.jsx';
import { builtinWallpapers, cuteQuotes, themePresets } from './lib/constants.js';
import { useLocalState } from './lib/storage.js';
import { buildCSV, calculateShift, formatDatePretty, groupBy, inRange, minutesToHM, saveBlob, startOfMonth, startOfWeek, startOfYear, endOfMonth, endOfWeek, endOfYear, toTimeLabel, todayISO, uid, weekdayLabel } from './lib/helpers.js';
import { parseScheduleText } from './lib/parser.js';

const tabs = [
  ['dashboard', Home, 'Dashboard'],
  ['planner', Calendar, 'Planner'],
  ['tasks', ListTodo, 'Tasks'],
  ['stats', BarChart3, 'Stats'],
  ['pay', Wallet, 'Pay'],
  ['settings', Settings, 'Settings'],
];

const defaultShiftForm = {
  id: '',
  date: todayISO(),
  branch: 'Vancouver Branch',
  startTime: '09:00',
  endTime: '17:00',
  breakMinutes: 30,
  paidBreak: false,
  note: '',
  tagsText: '',
  status: 'planned',
  isHoliday: false,
  hourlyRate: 18,
  bonus: 0,
  tip: 0,
  deduction: 0,
};

const defaultTaskForm = {
  id: '',
  title: '',
  date: todayISO(),
  category: 'work',
  priority: 'medium',
  completed: false,
  recurring: 'none',
  reminder: '',
  note: '',
};

export default function App() {
  const [state, setState] = useLocalState();
  const [tab, setTab] = useState('dashboard');
  const [scheduleText, setScheduleText] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);
  const [parseErrors, setParseErrors] = useState([]);
  const [shiftForm, setShiftForm] = useState({
    ...defaultShiftForm,
    breakMinutes: state.settings.defaultBreakMinutes,
    paidBreak: state.settings.paidBreak,
    hourlyRate: state.settings.hourlyRate,
  });
  const [taskForm, setTaskForm] = useState(defaultTaskForm);
  const [monthCursor, setMonthCursor] = useState(new Date());
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [installBannerClosed, setInstallBannerClosed] = useState(false);
  const [serviceWorkerWaiting, setServiceWorkerWaiting] = useState(false);
  const fileInputRef = useRef(null);

  const theme = themePresets[state.settings.theme] || themePresets.sky;
  const wallpaper = state.settings.customWallpaper || state.settings.wallpaper;
  const today = todayISO();
  const quote = cuteQuotes[new Date().getDate() % cuteQuotes.length];

  useEffect(() => {
    function onBeforeInstallPrompt(e) {
      e.preventDefault();
      setInstallPromptEvent(e);
    }
    function onAppInstalled() {
      setInstallPromptEvent(null);
    }
    function onPwaNeedRefresh() {
      setServiceWorkerWaiting(true);
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('pwa-needs-refresh', onPwaNeedRefresh);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('pwa-needs-refresh', onPwaNeedRefresh);
    };
  }, []);

  useEffect(() => {
    setShiftForm((prev) => ({
      ...prev,
      breakMinutes: prev.id ? prev.breakMinutes : state.settings.defaultBreakMinutes,
      paidBreak: prev.id ? prev.paidBreak : state.settings.paidBreak,
      hourlyRate: prev.id ? prev.hourlyRate : state.settings.hourlyRate,
    }));
  }, [state.settings.defaultBreakMinutes, state.settings.hourlyRate, state.settings.paidBreak]);

  const decoratedShifts = useMemo(
    () => state.shifts.map((shift) => ({ ...shift, ...calculateShift(shift, state.settings) })),
    [state.shifts, state.settings]
  );

  const pushHistory = (partial) => {
    setState((prev) => ({
      ...prev,
      history: [{
        shifts: prev.shifts,
        tasks: prev.tasks,
        reminders: prev.reminders,
        settings: prev.settings,
      }, ...prev.history].slice(0, 20),
      ...partial,
    }));
  };

  const undoLast = () => {
    if (!state.history.length) return;
    const [latest, ...rest] = state.history;
    setState((prev) => ({ ...prev, ...latest, history: rest }));
  };

  const weekStart = startOfWeek(new Date());
  const weekEnd = endOfWeek(new Date());
  const monthStart = startOfMonth(new Date());
  const monthEnd = endOfMonth(new Date());
  const yearStart = startOfYear(new Date());
  const yearEnd = endOfYear(new Date());

  const todayShifts = decoratedShifts.filter((s) => s.date === today);
  const weekShifts = decoratedShifts.filter((s) => inRange(s.date, weekStart, weekEnd));
  const monthShifts = decoratedShifts.filter((s) => inRange(s.date, monthStart, monthEnd));
  const yearShifts = decoratedShifts.filter((s) => inRange(s.date, yearStart, yearEnd));

  const todayTasks = state.tasks.filter((t) => t.date === today);

  const totals = {
    todayMinutes: todayShifts.reduce((a, b) => a + b.workingMinutes, 0),
    todayBreakMinutes: todayShifts.reduce((a, b) => a + Number(b.breakMinutes || 0), 0),
    todayPay: todayShifts.reduce((a, b) => a + b.grossPay, 0),
    weekMinutes: weekShifts.reduce((a, b) => a + b.workingMinutes, 0),
    weekPay: weekShifts.reduce((a, b) => a + b.grossPay, 0),
    monthMinutes: monthShifts.reduce((a, b) => a + b.workingMinutes, 0),
    monthPay: monthShifts.reduce((a, b) => a + b.grossPay, 0),
    yearMinutes: yearShifts.reduce((a, b) => a + b.workingMinutes, 0),
    yearPay: yearShifts.reduce((a, b) => a + b.grossPay, 0),
  };

  const completedTodayTasks = todayTasks.filter((t) => t.completed).length;
  const todayTaskRate = todayTasks.length ? (completedTodayTasks / todayTasks.length) * 100 : 0;
  const weekGoalProgress = Math.min(100, (totals.weekMinutes / Math.max(1, state.settings.weeklyGoalHours * 60)) * 100);

  const streak = useMemo(() => {
    const completedDates = new Set(state.tasks.filter((t) => t.completed).map((t) => t.date));
    let count = 0;
    const cursor = new Date();
    while (completedDates.has(cursor.toISOString().slice(0, 10))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }, [state.tasks]);

  const weekChartData = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const items = decoratedShifts.filter((s) => s.date === iso);
      return {
        day: d.toLocaleDateString(undefined, { weekday: 'short' }),
        hours: Number((items.reduce((a, b) => a + b.workingMinutes, 0) / 60).toFixed(2)),
        pay: Number(items.reduce((a, b) => a + b.grossPay, 0).toFixed(2)),
      };
    });
  }, [decoratedShifts, weekStart]);

  const monthTrendData = useMemo(() => {
    const grouped = groupBy(monthShifts, (s) => s.date);
    return Object.keys(grouped).sort().map((date) => ({
      date: date.slice(5),
      hours: Number((grouped[date].reduce((a, b) => a + b.workingMinutes, 0) / 60).toFixed(2)),
      pay: Number(grouped[date].reduce((a, b) => a + b.grossPay, 0).toFixed(2)),
    }));
  }, [monthShifts]);

  const locationPieData = useMemo(() => {
    const grouped = groupBy(monthShifts, (s) => s.branch || 'Unknown');
    return Object.keys(grouped).map((name) => ({
      name,
      value: grouped[name].reduce((a, b) => a + b.workingMinutes, 0),
    }));
  }, [monthShifts]);

  const taskCategoryPieData = useMemo(() => {
    const grouped = groupBy(state.tasks, (t) => t.category || 'other');
    return Object.keys(grouped).map((name) => ({ name, value: grouped[name].length }));
  }, [state.tasks]);

  const busyBranch = useMemo(() => {
    return [...locationPieData].sort((a, b) => b.value - a.value)[0]?.name || '—';
  }, [locationPieData]);

  const monthCalendarDays = useMemo(() => {
    const firstDay = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1);
    const gridStart = new Date(firstDay);
    gridStart.setDate(firstDay.getDate() - ((firstDay.getDay() + 6) % 7));
    return Array.from({ length: 42 }).map((_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [monthCursor]);

  const updateSettings = (partial) => pushHistory({ settings: { ...state.settings, ...partial } });

  const resetShiftForm = () => {
    setShiftForm({
      ...defaultShiftForm,
      breakMinutes: state.settings.defaultBreakMinutes,
      paidBreak: state.settings.paidBreak,
      hourlyRate: state.settings.hourlyRate,
    });
  };

  const resetTaskForm = () => setTaskForm(defaultTaskForm);

  const saveShift = () => {
    const branch = shiftForm.branch || 'Vancouver Branch';
    const payload = {
      ...shiftForm,
      branch,
      breakMinutes: Number(shiftForm.breakMinutes || 0),
      hourlyRate: Number(shiftForm.hourlyRate || 0),
      bonus: Number(shiftForm.bonus || 0),
      tip: Number(shiftForm.tip || 0),
      deduction: Number(shiftForm.deduction || 0),
      tags: shiftForm.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      isWeekend: [0, 6].includes(new Date(`${shiftForm.date}T00:00:00`).getDay()),
    };
    delete payload.tagsText;

    if (shiftForm.id) {
      pushHistory({ shifts: state.shifts.map((s) => (s.id === shiftForm.id ? payload : s)) });
    } else {
      pushHistory({ shifts: [{ ...payload, id: uid('shift') }, ...state.shifts] });
    }
    resetShiftForm();
  };

  const editShift = (shift) => {
    setShiftForm({ ...shift, tagsText: (shift.tags || []).join(', ') });
    setTab('planner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteShift = (id) => pushHistory({ shifts: state.shifts.filter((s) => s.id !== id) });

  const copyLastWeek = () => {
    const sourceStart = new Date(weekStart);
    sourceStart.setDate(sourceStart.getDate() - 7);
    const sourceEnd = new Date(sourceStart);
    sourceEnd.setDate(sourceEnd.getDate() + 6);
    const lastWeek = state.shifts.filter((s) => inRange(s.date, sourceStart, sourceEnd));
    const cloned = lastWeek.map((s) => {
      const newDate = new Date(`${s.date}T00:00:00`);
      newDate.setDate(newDate.getDate() + 7);
      return { ...s, id: uid('shift'), date: newDate.toISOString().slice(0, 10), note: `${s.note || ''}${s.note ? ' · ' : ''}Copied from last week` };
    });
    pushHistory({ shifts: [...cloned, ...state.shifts] });
  };

  const parseSchedule = () => {
    const { shifts, errors } = parseScheduleText(scheduleText, state.settings);
    setParsedPreview(shifts);
    setParseErrors(errors);
  };

  const importParsed = () => {
    pushHistory({ shifts: [...parsedPreview, ...state.shifts] });
    setParsedPreview([]);
    setParseErrors([]);
    setScheduleText('');
  };

  const saveTask = () => {
    const payload = { ...taskForm };
    if (taskForm.id) {
      pushHistory({ tasks: state.tasks.map((t) => (t.id === taskForm.id ? payload : t)) });
    } else {
      pushHistory({ tasks: [{ ...payload, id: uid('task') }, ...state.tasks] });
    }
    resetTaskForm();
  };

  const editTask = (task) => {
    setTaskForm(task);
    setTab('tasks');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteTask = (id) => pushHistory({ tasks: state.tasks.filter((t) => t.id !== id) });
  const toggleTask = (id) => pushHistory({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)) });

  const exportJSON = () => saveBlob('kawaii-shift-planner-backup.json', JSON.stringify(state, null, 2));

  const exportShiftsCSV = () => {
    const rows = decoratedShifts.map((s) => ({
      date: s.date,
      weekday: weekdayLabel(s.date),
      branch: s.branch,
      startTime: s.startTime,
      endTime: s.endTime,
      breakMinutes: s.breakMinutes,
      workingMinutes: s.workingMinutes,
      overtimeMinutes: s.overtimeMinutes,
      grossPay: s.grossPay.toFixed(2),
      status: s.status,
      tags: (s.tags || []).join(' | '),
      note: s.note || '',
    }));
    saveBlob('shifts.csv', buildCSV(rows), 'text/csv;charset=utf-8');
  };

  const exportTasksCSV = () => {
    const rows = state.tasks.map((t) => ({
      date: t.date,
      title: t.title,
      category: t.category,
      priority: t.priority,
      completed: t.completed,
      recurring: t.recurring,
      reminder: t.reminder,
      note: t.note,
    }));
    saveBlob('tasks.csv', buildCSV(rows), 'text/csv;charset=utf-8');
  };

  const importBackup = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setState(parsed);
      } catch {
        alert('Import failed. Please choose a valid JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleInstall = async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    setInstallPromptEvent(null);
  };

  const reloadForUpdate = async () => {
    try {
      if (typeof window.__KAWAII_UPDATE_SW__ === 'function') {
        await window.__KAWAII_UPDATE_SW__(true);
      } else {
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  };

  return (
    <div
      className={`app-shell ${state.settings.darkMode ? 'dark' : ''}`}
      style={{
        '--primary': theme.primary,
        '--secondary': theme.secondary,
        '--accent': theme.accent,
        '--text': theme.text,
        '--surface': theme.surface,
        '--border': theme.border,
        '--rounded': `${state.settings.rounded}px`,
        '--overlay': state.settings.wallpaperOverlay,
        backgroundImage: `linear-gradient(rgba(255,255,255,${state.settings.darkMode ? 0.10 : state.settings.wallpaperOverlay}), rgba(255,255,255,${state.settings.darkMode ? 0.10 : state.settings.wallpaperOverlay})), url(${wallpaper})`,
      }}
    >
      <div className="app-overlay">
        <main className="container">
          <InstallBanner
            canInstall={!installBannerClosed && !!installPromptEvent}
            onInstall={handleInstall}
            onClose={() => setInstallBannerClosed(true)}
            theme={theme}
          />

          {serviceWorkerWaiting ? (
            <div className="update-banner" style={{ background: theme.surface, borderColor: theme.border }}>
              <div>
                <div className="install-title">New version ready</div>
                <div className="muted small">Reload to update the installed app with the latest files.</div>
              </div>
              <button className="btn btn-primary" style={{ background: theme.accent }} onClick={reloadForUpdate}>Reload</button>
            </div>
          ) : null}

          <header className="hero card" style={{ background: theme.surface, borderColor: theme.border }}>
            <div className="hero-left">
              <div className="hero-badge" style={{ background: theme.secondary, color: theme.accent }}>
                <Sparkles size={22} />
              </div>
              <div>
                <h1>Kawaii Shift Planner</h1>
                <p className="muted">Cute schedule, work hours, tasks, paycheck, and home-screen installable PWA.</p>
              </div>
            </div>
            <div className="hero-actions">
              <button className="btn" onClick={undoLast}><TimerReset size={16} /> Undo</button>
              <button className="btn" onClick={exportJSON}><Download size={16} /> Backup</button>
              <button className="btn" onClick={() => fileInputRef.current?.click()}><Upload size={16} /> Import</button>
              <input ref={fileInputRef} type="file" accept="application/json" hidden onChange={importBackup} />
              <button className="btn btn-primary" style={{ background: theme.accent }} onClick={() => updateSettings({ darkMode: !state.settings.darkMode })}>
                {state.settings.darkMode ? <Sun size={16} /> : <Moon size={16} />}
                {state.settings.darkMode ? 'Light' : 'Dark'}
              </button>
            </div>
          </header>

          <section className="quote card" style={{ background: theme.surface, borderColor: theme.border }}>
            <div>
              <div className="muted small">Today’s little reminder</div>
              <div className="quote-line">{quote}</div>
              <div className="muted small">{formatDatePretty(today)} · weekly goal {state.settings.weeklyGoalHours}h</div>
            </div>
            <div className="goal-box">
              <div className="goal-row"><span>Weekly progress</span><strong>{(totals.weekMinutes / 60).toFixed(1)}h / {state.settings.weeklyGoalHours}h</strong></div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${weekGoalProgress}%`, background: theme.accent }} /></div>
            </div>
          </section>

          <nav className="tabbar">
            {tabs.map(([key, Icon, label]) => (
              <button
                key={key}
                className={`tab-btn ${tab === key ? 'active' : ''}`}
                onClick={() => setTab(key)}
                style={tab === key ? { background: theme.accent, color: '#fff' } : { background: theme.surface, borderColor: theme.border }}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
          </nav>

          {tab === 'dashboard' && (
            <div className="stack gap-lg">
              <div className="stats-grid">
                <StatCard icon={Clock} title="Today Work" value={minutesToHM(totals.todayMinutes)} sub={`${totals.todayBreakMinutes} min break`} theme={theme} />
                <StatCard icon={Wallet} title="Today Pay" value={`${state.settings.currency} ${totals.todayPay.toFixed(2)}`} sub={`${todayShifts.length} shift(s)`} theme={theme} />
                <StatCard icon={Calendar} title="This Week" value={minutesToHM(totals.weekMinutes)} sub={`${weekShifts.length} shifts`} theme={theme} />
                <StatCard icon={CheckCircle2} title="Today Tasks" value={`${completedTodayTasks}/${todayTasks.length || 0}`} sub={`${todayTaskRate.toFixed(0)}% completed`} theme={theme} />
              </div>

              <div className="grid two-one">
                <Panel title="Weekly Hours" icon={BarChart3} theme={theme}>
                  <div className="chart-wrap tall">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weekChartData}>
                        <XAxis dataKey="day" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="hours" fill={theme.accent} radius={[12, 12, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>

                <Panel title="Quick View" icon={Target} theme={theme}>
                  <div className="stack gap-md">
                    <div className="mini-card" style={{ background: theme.secondary }}>
                      <div className="mini-label">This month</div>
                      <div className="mini-value">{(totals.monthMinutes / 60).toFixed(1)}h</div>
                      <div className="muted small">{state.settings.currency} {totals.monthPay.toFixed(2)}</div>
                    </div>
                    <div className="mini-card" style={{ background: theme.secondary }}>
                      <div className="mini-label">Task streak</div>
                      <div className="mini-value with-icon"><Trophy size={18} /> {streak} day(s)</div>
                      <div className="muted small">A little consistency goes a long way.</div>
                    </div>
                    <div className="mini-card" style={{ background: theme.secondary }}>
                      <div className="mini-label">Year so far</div>
                      <div className="mini-value">{(totals.yearMinutes / 60).toFixed(1)}h</div>
                      <div className="muted small">{state.settings.currency} {totals.yearPay.toFixed(2)}</div>
                    </div>
                  </div>
                </Panel>
              </div>

              <div className="grid two">
                <Panel title="Today’s Shifts" icon={Briefcase} theme={theme}>
                  <div className="list-stack">
                    {todayShifts.length ? todayShifts.map((shift) => (
                      <article key={shift.id} className="list-card" style={{ background: theme.secondary }}>
                        <div>
                          <div className="list-title">{shift.branch}</div>
                          <div className="muted small">{shift.startTime ? `${toTimeLabel(shift.startTime)} - ${toTimeLabel(shift.endTime)}` : 'Off'}</div>
                          <div className="muted tiny">{minutesToHM(shift.workingMinutes)} · break {shift.breakMinutes}m</div>
                        </div>
                        <span className="pill" style={{ background: theme.accent, color: '#fff' }}>{state.settings.currency} {shift.grossPay.toFixed(2)}</span>
                      </article>
                    )) : <div className="empty" style={{ background: theme.secondary }}>No shift today. Cozy reset day 💭</div>}
                  </div>
                </Panel>

                <Panel title="Today’s Tasks" icon={ListTodo} theme={theme}>
                  <div className="list-stack">
                    {todayTasks.length ? todayTasks.map((task) => (
                      <article key={task.id} className="list-card" style={{ background: theme.secondary }}>
                        <div className="task-row-left">
                          <button className="icon-btn successish" onClick={() => toggleTask(task.id)}>
                            <CheckCircle2 size={18} className={task.completed ? '' : 'icon-faded'} />
                          </button>
                          <div>
                            <div className={`list-title ${task.completed ? 'line-through muted' : ''}`}>{task.title}</div>
                            <div className="muted tiny">{task.category} · {task.priority}</div>
                          </div>
                        </div>
                        <div className="row gap-sm">
                          <button className="icon-btn" onClick={() => editTask(task)}><Edit3 size={16} /></button>
                          <button className="icon-btn" onClick={() => deleteTask(task.id)}><Trash2 size={16} /></button>
                        </div>
                      </article>
                    )) : <div className="empty" style={{ background: theme.secondary }}>No tasks yet. Add a cute checklist to stay on track 🌼</div>}
                  </div>
                </Panel>
              </div>
            </div>
          )}

          {tab === 'planner' && (
            <div className="stack gap-lg">
              <div className="grid two-one">
                <Panel title="Add or Edit Shift" icon={PencilLine} theme={theme}>
                  <div className="form-grid">
                    <label><span>Date</span><input type="date" value={shiftForm.date} onChange={(e) => setShiftForm((p) => ({ ...p, date: e.target.value }))} /></label>
                    <label><span>Branch</span><input value={shiftForm.branch} onChange={(e) => setShiftForm((p) => ({ ...p, branch: e.target.value }))} placeholder="Vancouver Branch" /></label>
                    <label><span>Start</span><input type="time" value={shiftForm.startTime} onChange={(e) => setShiftForm((p) => ({ ...p, startTime: e.target.value }))} /></label>
                    <label><span>End</span><input type="time" value={shiftForm.endTime} onChange={(e) => setShiftForm((p) => ({ ...p, endTime: e.target.value }))} /></label>
                    <label><span>Break (min)</span><input type="number" value={shiftForm.breakMinutes} onChange={(e) => setShiftForm((p) => ({ ...p, breakMinutes: e.target.value }))} /></label>
                    <label><span>Hourly rate</span><input type="number" value={shiftForm.hourlyRate} onChange={(e) => setShiftForm((p) => ({ ...p, hourlyRate: e.target.value }))} /></label>
                    <label><span>Bonus</span><input type="number" value={shiftForm.bonus} onChange={(e) => setShiftForm((p) => ({ ...p, bonus: e.target.value }))} /></label>
                    <label><span>Tip</span><input type="number" value={shiftForm.tip} onChange={(e) => setShiftForm((p) => ({ ...p, tip: e.target.value }))} /></label>
                    <label><span>Deduction</span><input type="number" value={shiftForm.deduction} onChange={(e) => setShiftForm((p) => ({ ...p, deduction: e.target.value }))} /></label>
                    <label>
                      <span>Status</span>
                      <select value={shiftForm.status} onChange={(e) => setShiftForm((p) => ({ ...p, status: e.target.value }))}>
                        <option value="planned">Planned</option>
                        <option value="worked">Worked</option>
                        <option value="off">Off</option>
                      </select>
                    </label>
                  </div>

                  <div className="switch-card" style={{ background: theme.secondary }}>
                    <div>
                      <strong>Paid break</strong>
                      <div className="muted tiny">If enabled, break time still counts toward paid hours.</div>
                    </div>
                    <input type="checkbox" checked={shiftForm.paidBreak} onChange={(e) => setShiftForm((p) => ({ ...p, paidBreak: e.target.checked }))} />
                  </div>

                  <div className="switch-card" style={{ background: theme.secondary }}>
                    <div>
                      <strong>Holiday shift</strong>
                      <div className="muted tiny">Uses holiday multiplier from settings.</div>
                    </div>
                    <input type="checkbox" checked={shiftForm.isHoliday} onChange={(e) => setShiftForm((p) => ({ ...p, isHoliday: e.target.checked }))} />
                  </div>

                  <label className="block-field"><span>Tags</span><input value={shiftForm.tagsText} onChange={(e) => setShiftForm((p) => ({ ...p, tagsText: e.target.value }))} placeholder="intern, branch, evening" /></label>
                  <label className="block-field"><span>Note</span><textarea value={shiftForm.note} onChange={(e) => setShiftForm((p) => ({ ...p, note: e.target.value }))} placeholder="Anything important to remember..." /></label>

                  <div className="row wrap gap-sm">
                    <button className="btn btn-primary" style={{ background: theme.accent }} onClick={saveShift}><Plus size={16} /> {shiftForm.id ? 'Update Shift' : 'Save Shift'}</button>
                    <button className="btn" onClick={resetShiftForm}><X size={16} /> Clear</button>
                    <button className="btn" onClick={copyLastWeek}><Copy size={16} /> Copy Last Week</button>
                  </div>
                </Panel>

                <div className="stack gap-lg">
                  <Panel title="Auto Parse Schedule Text" icon={Wand2} theme={theme}>
                    <label className="block-field"><span>Paste your paragraph</span>
                      <textarea
                        value={scheduleText}
                        onChange={(e) => setScheduleText(e.target.value)}
                        placeholder="周一 Vancouver Branch 2-7pm, 周二 12-5pm, 周三 1:30-6:30pm, 周四 12-6:30pm, 周五周六休息, 周日 Richmond Branch 2-7pm, 每天休息半小时"
                      />
                    </label>
                    <div className="row wrap gap-sm">
                      <button className="btn btn-primary" style={{ background: theme.accent }} onClick={parseSchedule}><Sparkles size={16} /> Parse</button>
                      {!!parsedPreview.length && <button className="btn" onClick={importParsed}><Upload size={16} /> Import Parsed</button>}
                    </div>
                    {!!parseErrors.length && (
                      <div className="error-box">
                        {parseErrors.map((err, index) => <div key={index}>• {err}</div>)}
                      </div>
                    )}
                    {!!parsedPreview.length && (
                      <div className="list-stack top-gap">
                        {parsedPreview.map((shift) => {
                          const calc = calculateShift(shift, state.settings);
                          return (
                            <div key={shift.id} className="list-card" style={{ background: theme.secondary }}>
                              <div>
                                <div className="list-title">{formatDatePretty(shift.date)}</div>
                                <div className="muted small">{shift.branch}</div>
                                <div className="muted tiny">{shift.startTime ? `${toTimeLabel(shift.startTime)} - ${toTimeLabel(shift.endTime)}` : 'Off'} · break {shift.breakMinutes}m · work {minutesToHM(calc.workingMinutes)}</div>
                              </div>
                              <span className="pill" style={{ background: theme.accent, color: '#fff' }}>{state.settings.currency} {calc.grossPay.toFixed(2)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Panel>

                  <Panel title="Shift List" icon={Calendar} theme={theme}>
                    <div className="list-scroll">
                      {decoratedShifts.length ? decoratedShifts
                        .slice()
                        .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
                        .map((shift) => (
                          <article key={shift.id} className="list-card vertical-on-mobile" style={{ background: theme.secondary }}>
                            <div>
                              <div className="row wrap gap-sm align-center">
                                <div className="list-title">{formatDatePretty(shift.date)}</div>
                                <span className="badge">{shift.branch}</span>
                                <span className="badge">{shift.status}</span>
                              </div>
                              <div className="muted small">{shift.startTime ? `${toTimeLabel(shift.startTime)} - ${toTimeLabel(shift.endTime)}` : 'Off'}</div>
                              <div className="muted tiny">break {shift.breakMinutes}m · work {minutesToHM(shift.workingMinutes)} · OT {minutesToHM(shift.overtimeMinutes)} · {state.settings.currency} {shift.grossPay.toFixed(2)}</div>
                              {shift.note ? <div className="muted tiny top-gap-xs">{shift.note}</div> : null}
                            </div>
                            <div className="row gap-sm self-end-mobile">
                              <button className="icon-btn" onClick={() => editShift(shift)}><Edit3 size={16} /></button>
                              <button className="icon-btn" onClick={() => deleteShift(shift.id)}><Trash2 size={16} /></button>
                            </div>
                          </article>
                        )) : <div className="empty" style={{ background: theme.secondary }}>No shifts yet. Add one or paste your weekly paragraph 🌈</div>}
                    </div>
                  </Panel>
                </div>
              </div>

              <Panel
                title="Monthly Calendar"
                subtitle="See shift hours inside each day card"
                icon={Calendar}
                theme={theme}
                actions={
                  <div className="row gap-sm">
                    <button className="icon-btn" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
                    <strong>{monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong>
                    <button className="icon-btn" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
                  </div>
                }
              >
                <div className="calendar-grid-head">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day}>{day}</div>)}
                </div>
                <div className="calendar-grid-body">
                  {monthCalendarDays.map((d) => {
                    const iso = d.toISOString().slice(0, 10);
                    const items = decoratedShifts.filter((s) => s.date === iso);
                    const hours = items.reduce((a, b) => a + b.workingMinutes, 0) / 60;
                    const isCurrentMonth = d.getMonth() === monthCursor.getMonth();
                    const isToday = iso === today;
                    return (
                      <div key={iso} className={`calendar-day ${!isCurrentMonth ? 'faded' : ''} ${isToday ? 'today' : ''}`} style={{ background: isToday ? theme.primary : theme.surface, borderColor: theme.border }}>
                        <div className="row space-between align-center">
                          <strong>{d.getDate()}</strong>
                          {items.length ? <span className="pill mini" style={{ background: theme.accent, color: '#fff' }}>{hours.toFixed(1)}h</span> : null}
                        </div>
                        <div className="day-mini-stack">
                          {items.slice(0, 2).map((s) => <div key={s.id} className="mini-slot" style={{ background: theme.secondary }}>{s.startTime ? `${s.startTime}-${s.endTime}` : 'Off'}</div>)}
                          {items.length > 2 ? <div className="muted tiny">+{items.length - 2} more</div> : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </div>
          )}

          {tab === 'tasks' && (
            <div className="grid two-one stack-mobile gap-lg">
              <Panel title="Task Check-in" icon={ListTodo} theme={theme}>
                <div className="form-grid single-gap">
                  <label className="block-field"><span>Task title</span><input value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} placeholder="Clock in, write report, study 1 hour..." /></label>
                  <label><span>Date</span><input type="date" value={taskForm.date} onChange={(e) => setTaskForm((p) => ({ ...p, date: e.target.value }))} /></label>
                  <label>
                    <span>Category</span>
                    <select value={taskForm.category} onChange={(e) => setTaskForm((p) => ({ ...p, category: e.target.value }))}>
                      <option value="work">Work</option>
                      <option value="study">Study</option>
                      <option value="life">Life</option>
                      <option value="health">Health</option>
                      <option value="finance">Finance</option>
                    </select>
                  </label>
                  <label>
                    <span>Priority</span>
                    <select value={taskForm.priority} onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>
                  <label>
                    <span>Recurring</span>
                    <select value={taskForm.recurring} onChange={(e) => setTaskForm((p) => ({ ...p, recurring: e.target.value }))}>
                      <option value="none">None</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </label>
                  <label className="block-field"><span>Reminder</span><input value={taskForm.reminder} onChange={(e) => setTaskForm((p) => ({ ...p, reminder: e.target.value }))} placeholder="30 min before shift" /></label>
                  <label className="block-field"><span>Note</span><textarea value={taskForm.note} onChange={(e) => setTaskForm((p) => ({ ...p, note: e.target.value }))} /></label>
                </div>
                <div className="switch-card" style={{ background: theme.secondary }}>
                  <div>
                    <strong>Mark as completed</strong>
                    <div className="muted tiny">Good for retroactive logging and streaks.</div>
                  </div>
                  <input type="checkbox" checked={taskForm.completed} onChange={(e) => setTaskForm((p) => ({ ...p, completed: e.target.checked }))} />
                </div>
                <div className="row wrap gap-sm">
                  <button className="btn btn-primary" style={{ background: theme.accent }} onClick={saveTask}><Plus size={16} /> {taskForm.id ? 'Update Task' : 'Save Task'}</button>
                  <button className="btn" onClick={resetTaskForm}><X size={16} /> Clear</button>
                </div>
              </Panel>

              <Panel title="Task List" icon={CheckCircle2} theme={theme}>
                <div className="list-scroll tall-scroll">
                  {state.tasks.length ? state.tasks.map((task) => (
                    <article key={task.id} className="list-card vertical-on-mobile" style={{ background: theme.secondary }}>
                      <div className="task-row-left">
                        <button className="icon-btn successish" onClick={() => toggleTask(task.id)}>
                          <CheckCircle2 size={18} className={task.completed ? '' : 'icon-faded'} />
                        </button>
                        <div>
                          <div className={`list-title ${task.completed ? 'line-through muted' : ''}`}>{task.title}</div>
                          <div className="row wrap gap-sm top-gap-xs">
                            <span className="badge">{formatDatePretty(task.date)}</span>
                            <span className="badge">{task.category}</span>
                            <span className="badge">{task.priority}</span>
                            {task.recurring !== 'none' ? <span className="badge">{task.recurring}</span> : null}
                          </div>
                          {task.note ? <div className="muted tiny top-gap-xs">{task.note}</div> : null}
                        </div>
                      </div>
                      <div className="row gap-sm self-end-mobile">
                        <button className="icon-btn" onClick={() => editTask(task)}><Edit3 size={16} /></button>
                        <button className="icon-btn" onClick={() => deleteTask(task.id)}><Trash2 size={16} /></button>
                      </div>
                    </article>
                  )) : <div className="empty" style={{ background: theme.secondary }}>No tasks yet. Add recurring routines and cute little wins 💗</div>}
                </div>
              </Panel>
            </div>
          )}

          {tab === 'stats' && (
            <div className="stack gap-lg">
              <div className="grid two">
                <Panel title="Monthly Hours Trend" icon={BarChart3} theme={theme}>
                  <div className="chart-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthTrendData}>
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="hours" stroke={theme.accent} strokeWidth={3} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
                <Panel title="Monthly Pay Trend" icon={Wallet} theme={theme}>
                  <div className="chart-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthTrendData}>
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="pay" stroke={theme.primary} strokeWidth={3} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
              </div>

              <div className="grid two">
                <Panel title="Location Time Share" icon={MapPin} theme={theme}>
                  <div className="chart-wrap pie-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={locationPieData} dataKey="value" nameKey="name" outerRadius={96} label>
                          {locationPieData.map((_, i) => <Cell key={i} fill={[theme.accent, theme.primary, '#ffd3e1', '#b6e3c0', '#d8c7ff'][i % 5]} />)}
                        </Pie>
                        <Tooltip formatter={(value) => minutesToHM(Number(value))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
                <Panel title="Task Categories" icon={Bell} theme={theme}>
                  <div className="chart-wrap pie-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={taskCategoryPieData} dataKey="value" nameKey="name" outerRadius={96} label>
                          {taskCategoryPieData.map((_, i) => <Cell key={i} fill={[theme.accent, theme.primary, '#ffd3e1', '#b6e3c0', '#d8c7ff'][i % 5]} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
              </div>

              <div className="stats-grid">
                <StatCard icon={Clock} title="Average / Week" value={`${(totals.weekMinutes / 60).toFixed(1)}h`} sub="Current week snapshot" theme={theme} />
                <StatCard icon={Briefcase} title="Monthly Shifts" value={String(monthShifts.length)} sub="All planned/worked records" theme={theme} />
                <StatCard icon={MapPin} title="Busy Branch" value={busyBranch} sub="Based on current month" theme={theme} />
                <StatCard icon={Trophy} title="Current Streak" value={`${streak} day(s)`} sub="Task completion streak" theme={theme} />
              </div>
            </div>
          )}

          {tab === 'pay' && (
            <div className="stack gap-lg">
              <div className="stats-grid">
                <StatCard icon={Wallet} title="Today" value={`${state.settings.currency} ${totals.todayPay.toFixed(2)}`} sub={minutesToHM(totals.todayMinutes)} theme={theme} />
                <StatCard icon={Wallet} title="Week" value={`${state.settings.currency} ${totals.weekPay.toFixed(2)}`} sub={minutesToHM(totals.weekMinutes)} theme={theme} />
                <StatCard icon={Wallet} title="Month" value={`${state.settings.currency} ${totals.monthPay.toFixed(2)}`} sub={minutesToHM(totals.monthMinutes)} theme={theme} />
                <StatCard icon={PiggyBank} title="Year" value={`${state.settings.currency} ${totals.yearPay.toFixed(2)}`} sub={minutesToHM(totals.yearMinutes)} theme={theme} />
              </div>

              <Panel
                title="Pay Breakdown"
                subtitle="Export your data any time"
                icon={Wallet}
                theme={theme}
                actions={
                  <div className="row wrap gap-sm">
                    <button className="btn" onClick={exportShiftsCSV}><Download size={16} /> Shifts CSV</button>
                    <button className="btn" onClick={exportTasksCSV}><Download size={16} /> Tasks CSV</button>
                  </div>
                }
              >
                <div className="list-stack">
                  {decoratedShifts.length ? decoratedShifts
                    .slice()
                    .sort((a, b) => `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`))
                    .map((shift) => (
                      <article key={shift.id} className="pay-grid-row" style={{ background: theme.secondary }}>
                        <div><div className="muted tiny">Date</div><div className="list-title">{formatDatePretty(shift.date)}</div></div>
                        <div><div className="muted tiny">Branch</div><div className="list-title">{shift.branch}</div></div>
                        <div><div className="muted tiny">Worked</div><div className="list-title">{minutesToHM(shift.workingMinutes)}</div></div>
                        <div><div className="muted tiny">Overtime</div><div className="list-title">{minutesToHM(shift.overtimeMinutes)}</div></div>
                        <div><div className="muted tiny">Rate</div><div className="list-title">{state.settings.currency} {Number(shift.hourlyRate || 0).toFixed(2)}/h</div></div>
                        <div><div className="muted tiny">Gross</div><div className="list-title">{state.settings.currency} {shift.grossPay.toFixed(2)}</div></div>
                      </article>
                    )) : <div className="empty" style={{ background: theme.secondary }}>No pay data yet. Add shifts with rates to calculate income 💸</div>}
                </div>
              </Panel>
            </div>
          )}

          {tab === 'settings' && (
            <div className="stack gap-lg">
              <div className="grid two">
                <Panel title="App Style" icon={ImageIcon} theme={theme}>
                  <div className="stack gap-md">
                    <div>
                      <div className="section-label">Theme preset</div>
                      <div className="theme-grid">
                        {Object.entries(themePresets).map(([key, preset]) => (
                          <button key={key} className={`theme-swatch ${state.settings.theme === key ? 'active' : ''}`} style={{ background: preset.secondary, borderColor: preset.border }} onClick={() => updateSettings({ theme: key })}>
                            <div className="row gap-sm">
                              <span className="dot" style={{ background: preset.primary }} />
                              <span className="dot" style={{ background: preset.accent }} />
                            </div>
                            <strong>{preset.name}</strong>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="section-label">Wallpaper library</div>
                      <div className="wallpaper-grid">
                        {builtinWallpapers.map((src) => (
                          <button key={src} className="wallpaper-thumb" onClick={() => updateSettings({ wallpaper: src, customWallpaper: '' })}>
                            <img src={src} alt="Wallpaper option" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="block-field"><span>Custom wallpaper URL</span><input value={state.settings.customWallpaper} onChange={(e) => updateSettings({ customWallpaper: e.target.value })} placeholder="Paste image URL here" /></label>
                    <label className="block-field"><span>Card roundness</span><input type="range" min="14" max="36" value={state.settings.rounded} onChange={(e) => updateSettings({ rounded: Number(e.target.value) })} /></label>
                    <label className="block-field"><span>Wallpaper overlay</span><input type="range" min="0" max="0.65" step="0.05" value={state.settings.wallpaperOverlay} onChange={(e) => updateSettings({ wallpaperOverlay: Number(e.target.value) })} /></label>
                    <div className="switch-card" style={{ background: theme.secondary }}>
                      <div>
                        <strong>Cute reminders</strong>
                        <div className="muted tiny">This stores your preference for notification features.</div>
                      </div>
                      <input type="checkbox" checked={state.settings.enableNotifications} onChange={(e) => updateSettings({ enableNotifications: e.target.checked })} />
                    </div>
                  </div>
                </Panel>

                <Panel title="Work & Pay Rules" icon={Settings} theme={theme}>
                  <div className="form-grid">
                    <label><span>Default hourly rate</span><input type="number" value={state.settings.hourlyRate} onChange={(e) => updateSettings({ hourlyRate: Number(e.target.value) })} /></label>
                    <label><span>Default break minutes</span><input type="number" value={state.settings.defaultBreakMinutes} onChange={(e) => updateSettings({ defaultBreakMinutes: Number(e.target.value) })} /></label>
                    <label><span>OT multiplier</span><input type="number" step="0.1" value={state.settings.overtimeMultiplier} onChange={(e) => updateSettings({ overtimeMultiplier: Number(e.target.value) })} /></label>
                    <label><span>OT threshold (h/day)</span><input type="number" step="0.5" value={state.settings.overtimeThresholdHoursPerDay} onChange={(e) => updateSettings({ overtimeThresholdHoursPerDay: Number(e.target.value) })} /></label>
                    <label><span>Weekend multiplier</span><input type="number" step="0.1" value={state.settings.weekendMultiplier} onChange={(e) => updateSettings({ weekendMultiplier: Number(e.target.value) })} /></label>
                    <label><span>Holiday multiplier</span><input type="number" step="0.1" value={state.settings.holidayMultiplier} onChange={(e) => updateSettings({ holidayMultiplier: Number(e.target.value) })} /></label>
                    <label><span>Weekly goal hours</span><input type="number" value={state.settings.weeklyGoalHours} onChange={(e) => updateSettings({ weeklyGoalHours: Number(e.target.value) })} /></label>
                    <label><span>Currency</span><input value={state.settings.currency} onChange={(e) => updateSettings({ currency: e.target.value.toUpperCase() })} /></label>
                  </div>

                  <div className="switch-card" style={{ background: theme.secondary }}>
                    <div>
                      <strong>Paid break by default</strong>
                      <div className="muted tiny">Can still be changed per shift.</div>
                    </div>
                    <input type="checkbox" checked={state.settings.paidBreak} onChange={(e) => updateSettings({ paidBreak: e.target.checked })} />
                  </div>

                  <div className="top-gap">
                    <div className="section-label">Branch rates</div>
                    <div className="stack gap-sm">
                      {Object.entries(state.settings.branchRates).map(([branch, rate]) => (
                        <div key={branch} className="row gap-sm">
                          <input value={branch} readOnly />
                          <input type="number" value={rate} onChange={(e) => updateSettings({ branchRates: { ...state.settings.branchRates, [branch]: Number(e.target.value) } })} />
                        </div>
                      ))}
                    </div>
                  </div>
                </Panel>
              </div>

              <Panel title="Data & Installation Notes" icon={Download} theme={theme}>
                <div className="grid three">
                  <div className="mini-card" style={{ background: theme.secondary }}>
                    <div className="mini-label">Local persistence</div>
                    <div className="muted small">Everything auto-saves in local storage for personal long-term use.</div>
                  </div>
                  <div className="mini-card" style={{ background: theme.secondary }}>
                    <div className="mini-label">Backup / restore</div>
                    <div className="muted small">Use Backup and Import at the top to move your data between devices.</div>
                  </div>
                  <div className="mini-card" style={{ background: theme.secondary }}>
                    <div className="mini-label">Install like an app</div>
                    <div className="muted small">On Android Chrome, open the deployed site and choose Add to Home screen or tap Install if prompted.</div>
                  </div>
                </div>
              </Panel>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
