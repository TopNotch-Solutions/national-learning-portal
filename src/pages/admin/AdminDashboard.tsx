import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiGet } from '../../lib/api';
import '../DashboardCharts.css';
import './ManageTeachers.css';

type NamedValue = { name?: string; label?: string; value: number };
type TrendPoint = { label: string; teachers: number; quizzes: number; papers: number };

type AdminStats = {
  totals: {
    admins: number;
    teachers: number;
    subjectsCovered: number;
    gradesCovered: number;
    quizzes: number;
    pastPapers: number;
    memos: number;
    topics: number;
    units: number;
    tips: number;
    images: number;
    videos: number;
  };
  teachersBySubject: NamedValue[];
  contentMix: NamedValue[];
  exploreMix: NamedValue[];
  trend: TrendPoint[];
  comparison: {
    staff: NamedValue[];
    exams: NamedValue[];
    media: NamedValue[];
  };
};

const PIE_COLORS = ['#1f4f8a', '#0ea5e9', '#14b8a6', '#f59e0b', '#c43c32', '#64748b', '#8b5cf6'];

function chartName(item: NamedValue) {
  return item.name || item.label || 'Item';
}

export default function AdminDashboard() {
  const year = new Date().getFullYear();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<AdminStats>('/api/admin/stats')
      .then(setStats)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load stats'))
      .finally(() => setLoading(false));
  }, []);

  const totals = stats?.totals;
  const contentPie = (stats?.contentMix || []).map((item) => ({
    name: chartName(item),
    value: Number(item.value) || 0,
  }));
  const subjectBars = (stats?.teachersBySubject || []).map((item) => ({
    name: chartName(item),
    value: Number(item.value) || 0,
  }));
  const trend = (stats?.trend || []).map((row) => ({
    ...row,
    label: String(row.label).slice(5),
  }));
  const staffCompare = stats?.comparison.staff || [];
  const examCompare = stats?.comparison.exams || [];

  return (
    <div className="td-page">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>Admin Dashboard</h1>
            <span className="td-cycle">{year} Academic Cycle</span>
          </div>
          <p className="td-lede">
            Portal overview with staffing trends, content mix, and quick links.
          </p>
        </div>
        <div className="td-header-actions">
          <Link className="td-btn ghost" to="/admin/admins">
            Manage Admins
          </Link>
          <Link className="td-btn primary" to="/admin/teachers">
            Manage Teachers
          </Link>
        </div>
      </header>

      {error && <p className="portal-message error">{error}</p>}

      <section className="td-stats" aria-label="Staffing statistics">
        <article className="td-stat">
          <div className="td-stat-icon">AD</div>
          <div>
            <p className="td-stat-label">Admins</p>
            <p className="td-stat-value">{loading ? '—' : String(totals?.admins ?? 0)}</p>
            <p className="td-stat-hint">Portal administrators</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">TC</div>
          <div>
            <p className="td-stat-label">Teachers</p>
            <p className="td-stat-value">{loading ? '—' : String(totals?.teachers ?? 0)}</p>
            <p className="td-stat-hint">Teaching accounts</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">SB</div>
          <div>
            <p className="td-stat-label">Subjects covered</p>
            <p className="td-stat-value">
              {loading ? '—' : String(totals?.subjectsCovered ?? 0)}
            </p>
            <p className="td-stat-hint">Unique teacher subjects</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">GR</div>
          <div>
            <p className="td-stat-label">Grades covered</p>
            <p className="td-stat-value">{loading ? '—' : String(totals?.gradesCovered ?? 0)}</p>
            <p className="td-stat-hint">Unique teacher grades</p>
          </div>
        </article>
      </section>

      <section className="dash-charts" aria-label="Dashboard charts">
        <article className="dash-chart-card dash-chart-wide">
          <p className="td-chip-label">7-day trend</p>
          <h2>Teachers, quizzes & papers</h2>
          <div className="dash-chart-body">
            {loading ? (
              <p className="dash-chart-empty">Loading chart…</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="teachers" stroke="#1f4f8a" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="quizzes" stroke="#0ea5e9" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="papers" stroke="#14b8a6" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dash-chart-card">
          <p className="td-chip-label">Pie</p>
          <h2>Content mix</h2>
          <div className="dash-chart-body">
            {loading ? (
              <p className="dash-chart-empty">Loading chart…</p>
            ) : contentPie.every((item) => item.value === 0) ? (
              <p className="dash-chart-empty">No content yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={contentPie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
                    {contentPie.map((entry, index) => (
                      <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dash-chart-card">
          <p className="td-chip-label">Comparison</p>
          <h2>Staff vs exams</h2>
          <div className="dash-chart-body">
            {loading ? (
              <p className="dash-chart-empty">Loading chart…</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    {
                      group: 'Staff',
                      Admins: staffCompare.find((i) => i.name === 'Admins')?.value || 0,
                      Teachers: staffCompare.find((i) => i.name === 'Teachers')?.value || 0,
                    },
                    {
                      group: 'Exams',
                      Papers: examCompare.find((i) => i.name === 'Past papers')?.value || 0,
                      Memos: examCompare.find((i) => i.name === 'Memos')?.value || 0,
                    },
                  ]}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="group" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Admins" fill="#1f4f8a" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Teachers" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Papers" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Memos" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dash-chart-card dash-chart-wide">
          <p className="td-chip-label">Teachers by subject</p>
          <h2>Coverage graph</h2>
          <div className="dash-chart-body">
            {loading ? (
              <p className="dash-chart-empty">Loading chart…</p>
            ) : subjectBars.length === 0 ? (
              <p className="dash-chart-empty">No teachers yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={subjectBars}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={60} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="value" stroke="#1f4f8a" fill="#bfd4f0" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>
      </section>

      <div className="td-dash-grid">
        <Link className="td-dash-card" to="/admin/admins">
          <p className="td-chip-label">Directory</p>
          <h2>Manage admins</h2>
          <p>Add, update, or remove administrator accounts.</p>
          <span className="td-dash-meta">
            {loading ? '…' : `${totals?.admins ?? 0} admin${(totals?.admins ?? 0) === 1 ? '' : 's'}`}
          </span>
        </Link>
        <Link className="td-dash-card" to="/admin/teachers">
          <p className="td-chip-label">Directory</p>
          <h2>Manage teachers</h2>
          <p>Maintain teacher accounts with grade and subject details.</p>
          <span className="td-dash-meta">
            {loading
              ? '…'
              : `${totals?.teachers ?? 0} teacher${(totals?.teachers ?? 0) === 1 ? '' : 's'}`}
          </span>
        </Link>
        <Link className="td-dash-card" to="/admin/historic-events">
          <p className="td-chip-label">Content</p>
          <h2>Historic events</h2>
          <p>Curate timeline events with region, year, coordinates, and images.</p>
          <span className="td-dash-meta">Write to historic_events</span>
        </Link>
        <Link className="td-dash-card" to="/admin/physical-features">
          <p className="td-chip-label">Content</p>
          <h2>Physical features</h2>
          <p>Capture landforms with geology, climate, conservation, and dimensions.</p>
          <span className="td-dash-meta">Write to physical_features</span>
        </Link>
        <Link className="td-dash-card" to="/admin/culture">
          <p className="td-chip-label">Content</p>
          <h2>Culture</h2>
          <p>Document cultural groups by region with descriptions and images.</p>
          <span className="td-dash-meta">Write to culture</span>
        </Link>
        <Link className="td-dash-card" to="/admin/events">
          <p className="td-chip-label">Content</p>
          <h2>Events</h2>
          <p>Capture festivals and events with venue, season, and admission type.</p>
          <span className="td-dash-meta">Write to events</span>
        </Link>
        <Link className="td-dash-card" to="/admin/gastronomy">
          <p className="td-chip-label">Content</p>
          <h2>Food</h2>
          <p>Document regional dishes with classification, ingredients, and images.</p>
          <span className="td-dash-meta">Write to gastronomy</span>
        </Link>
        <Link className="td-dash-card" to="/admin/explore">
          <p className="td-chip-label">Content</p>
          <h2>Explore content</h2>
          <p>Manage regional places across explore categories.</p>
          <span className="td-dash-meta">Write to explore_entries</span>
        </Link>
      </div>
    </div>
  );
}
