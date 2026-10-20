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
import { apiGet, getStoredUser } from '../../lib/api';
import '../DashboardCharts.css';
import '../admin/ManageTeachers.css';

type NamedValue = { name?: string; label?: string; value: number };
type TrendPoint = { label: string; quizzes: number; papers: number; memos: number };

type TeacherStats = {
  totals: {
    topics: number;
    units: number;
    tips: number;
    quizzes: number;
    pastPapers: number;
    memos: number;
    materials: number;
    images: number;
    videos: number;
    grade: string | null;
    subject: string | null;
  };
  contentMix: NamedValue[];
  mediaMix: NamedValue[];
  examsMix: NamedValue[];
  trend: TrendPoint[];
};

const PIE_COLORS = ['#1f4f8a', '#0ea5e9', '#14b8a6', '#f59e0b', '#c43c32', '#64748b'];

function chartName(item: NamedValue) {
  return item.name || item.label || 'Item';
}

export default function TeacherDashboard() {
  const year = new Date().getFullYear();
  const user = getStoredUser();
  const [stats, setStats] = useState<TeacherStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<TeacherStats>('/api/teacher/stats')
      .then(setStats)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load stats'))
      .finally(() => setLoading(false));
  }, []);

  const totals = stats?.totals;
  const examTotal = (totals?.pastPapers || 0) + (totals?.memos || 0);
  const assignment =
    user?.grade && user?.subject ? `${user.grade} · ${user.subject}` : 'Assignment required';

  const contentPie = (stats?.contentMix || []).map((item) => ({
    name: chartName(item),
    value: Number(item.value) || 0,
  }));
  const mediaBars = (stats?.mediaMix || []).map((item) => ({
    name: chartName(item),
    value: Number(item.value) || 0,
  }));
  const examBars = (stats?.examsMix || []).map((item) => ({
    name: chartName(item),
    value: Number(item.value) || 0,
  }));
  const trend = (stats?.trend || []).map((row) => ({
    ...row,
    label: String(row.label).slice(5),
  }));

  return (
    <div className="td-page">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>Teacher Dashboard</h1>
            <span className="td-cycle">{year} Academic Cycle</span>
          </div>
          <p className="td-lede">
            See how your content, quizzes, and exams are growing — then jump into the tools you need.
          </p>
        </div>
        <div className="td-header-actions">
          <Link className="td-btn ghost" to="/teacher/topics">
            Topics
          </Link>
          <Link className="td-btn primary" to="/teacher/quizzes">
            Manage quizzes
          </Link>
        </div>
      </header>

      {error && <p className="portal-message error">{error}</p>}

      <section className="td-stats" aria-label="Teaching materials overview">
        <article className="td-stat">
          <div className="td-stat-icon">TP</div>
          <div>
            <p className="td-stat-label">Topics</p>
            <p className="td-stat-value">{loading ? '—' : String(totals?.topics ?? 0)}</p>
            <p className="td-stat-hint">{assignment}</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">QZ</div>
          <div>
            <p className="td-stat-label">Quizzes</p>
            <p className="td-stat-value">{loading ? '—' : String(totals?.quizzes ?? 0)}</p>
            <p className="td-stat-hint">Assessments published</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">EX</div>
          <div>
            <p className="td-stat-label">Exams & memos</p>
            <p className="td-stat-value">{loading ? '—' : String(examTotal)}</p>
            <p className="td-stat-hint">
              {loading
                ? '…'
                : `${totals?.pastPapers ?? 0} papers · ${totals?.memos ?? 0} memos`}
            </p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">SB</div>
          <div>
            <p className="td-stat-label">Your subject</p>
            <p className="td-stat-value td-stat-value-text">{user?.subject || 'Not set'}</p>
            <p className="td-stat-hint">Registered teaching subject</p>
          </div>
        </article>
      </section>

      <section className="dash-charts" aria-label="Teaching charts">
        <article className="dash-chart-card dash-chart-wide">
          <p className="td-chip-label">7-day trend</p>
          <h2>Quizzes, papers & memos</h2>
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
                  <Line type="monotone" dataKey="quizzes" stroke="#1f4f8a" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="papers" stroke="#0ea5e9" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="memos" stroke="#14b8a6" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dash-chart-card">
          <p className="td-chip-label">Pie</p>
          <h2>Your content mix</h2>
          <div className="dash-chart-body">
            {loading ? (
              <p className="dash-chart-empty">Loading chart…</p>
            ) : contentPie.every((item) => item.value === 0) ? (
              <p className="dash-chart-empty">No content yet — start with Topics.</p>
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
          <h2>Exams vs media</h2>
          <div className="dash-chart-body">
            {loading ? (
              <p className="dash-chart-empty">Loading chart…</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    {
                      group: 'Exams',
                      Papers: examBars.find((i) => i.name === 'Past papers')?.value || 0,
                      Memos: examBars.find((i) => i.name === 'Memos')?.value || 0,
                    },
                    {
                      group: 'Media',
                      Images: mediaBars.find((i) => i.name === 'Images')?.value || 0,
                      Videos: mediaBars.find((i) => i.name === 'Videos')?.value || 0,
                    },
                  ]}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="group" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Papers" fill="#1f4f8a" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Memos" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Images" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Videos" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dash-chart-card dash-chart-wide">
          <p className="td-chip-label">Growth</p>
          <h2>Activity area graph</h2>
          <div className="dash-chart-body">
            {loading ? (
              <p className="dash-chart-empty">Loading chart…</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="quizzes" stackId="1" stroke="#1f4f8a" fill="#bfd4f0" />
                  <Area type="monotone" dataKey="papers" stackId="1" stroke="#0ea5e9" fill="#bae6fd" />
                  <Area type="monotone" dataKey="memos" stackId="1" stroke="#14b8a6" fill="#99f6e4" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>
      </section>

      <div className="td-dash-grid td-dash-grid-3">
        <Link className="td-dash-card" to="/teacher/topics">
          <p className="td-chip-label">Content</p>
          <h2>Topics</h2>
          <p>Create topics and core content for your assignment.</p>
          <span className="td-dash-meta">
            {loading ? '…' : `${totals?.topics ?? 0} topic${(totals?.topics ?? 0) === 1 ? '' : 's'}`}
          </span>
        </Link>
        <Link className="td-dash-card" to="/teacher/units">
          <p className="td-chip-label">Content</p>
          <h2>Units</h2>
          <p>Add units under a topic, then attach images and videos.</p>
          <span className="td-dash-meta">{assignment}</span>
        </Link>
        <Link className="td-dash-card" to="/teacher/tips">
          <p className="td-chip-label">Content</p>
          <h2>Tips</h2>
          <p>Share tips with an optional image under each topic.</p>
          <span className="td-dash-meta">
            {loading ? '…' : `${totals?.tips ?? 0} tip${(totals?.tips ?? 0) === 1 ? '' : 's'}`}
          </span>
        </Link>
        <Link className="td-dash-card" to="/teacher/media">
          <p className="td-chip-label">Content</p>
          <h2>Images &amp; videos</h2>
          <p>Upload media and attach it to a unit.</p>
          <span className="td-dash-meta">
            {loading
              ? '…'
              : `${totals?.images ?? 0} images · ${totals?.videos ?? 0} videos`}
          </span>
        </Link>
        <Link className="td-dash-card" to="/teacher/quizzes">
          <p className="td-chip-label">Assessment</p>
          <h2>Manage quizzes</h2>
          <p>Build true/false, single-choice, and multiple-choice quizzes.</p>
          <span className="td-dash-meta">
            {loading
              ? '…'
              : `${totals?.quizzes ?? 0} quiz${(totals?.quizzes ?? 0) === 1 ? '' : 'zes'}`}
          </span>
        </Link>
        <Link className="td-dash-card" to="/teacher/materials">
          <p className="td-chip-label">Subject</p>
          <h2>Manage materials</h2>
          <p>Upload textbooks, syllabus, and learning guides for your subject.</p>
          <span className="td-dash-meta">
            {loading
              ? '…'
              : `${totals?.materials ?? 0} material${(totals?.materials ?? 0) === 1 ? '' : 's'}`}
          </span>
        </Link>
        <Link className="td-dash-card" to="/teacher/exams">
          <p className="td-chip-label">Exams</p>
          <h2>Past papers & memos</h2>
          <p>Share exam papers and marking memoranda together.</p>
          <span className="td-dash-meta">
            {loading
              ? '…'
              : `${totals?.pastPapers ?? 0} paper${(totals?.pastPapers ?? 0) === 1 ? '' : 's'} · ${totals?.memos ?? 0} memo${(totals?.memos ?? 0) === 1 ? '' : 's'}`}
          </span>
        </Link>
      </div>
    </div>
  );
}
