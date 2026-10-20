import PortalShell from '../../components/PortalShell';

const adminNav = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/admins', label: 'Manage admins' },
  { to: '/admin/teachers', label: 'Manage teachers' },
  { to: '/admin/explore', label: 'Explore content' },
  { to: '/admin/historic-events', label: 'Historic events' },
  { to: '/admin/physical-features', label: 'Physical features' },
  { to: '/admin/culture', label: 'Culture' },
  { to: '/admin/events', label: 'Events' },
  { to: '/admin/gastronomy', label: 'Food' },
];

export default function AdminLayout() {
  return <PortalShell title="Admin portal" nav={adminNav} />;
}
