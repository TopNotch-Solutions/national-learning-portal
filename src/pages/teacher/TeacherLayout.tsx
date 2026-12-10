import PortalShell from '../../components/PortalShell';

const teacherNav = [
  { to: '/teacher', label: 'Dashboard', end: true },
  { to: '/teacher/lessons', label: 'Lessons (app)' },
  { to: '/teacher/topics', label: 'Manage topics' },
  { to: '/teacher/units', label: 'Manage units' },
  { to: '/teacher/tips', label: 'Manage tips' },
  { to: '/teacher/media', label: 'Images & videos' },
  { to: '/teacher/quizzes', label: 'Manage quizzes' },
  { to: '/teacher/materials', label: 'Manage materials' },
  { to: '/teacher/exams', label: 'Past papers & memos' },
];

export default function TeacherLayout() {
  return <PortalShell title="Teacher portal" nav={teacherNav} />;
}
