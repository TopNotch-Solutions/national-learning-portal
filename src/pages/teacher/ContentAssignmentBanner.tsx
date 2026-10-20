type ContentAssignmentBannerProps = {
  loading: boolean;
  hasAssignment: boolean;
  profileGrade: string;
  profileSubject: string;
  assignmentError: string | null;
};

export default function ContentAssignmentBanner({
  loading,
  hasAssignment,
  profileGrade,
  profileSubject,
  assignmentError,
}: ContentAssignmentBannerProps) {
  return (
    <div className="content-assignment-banner">
      <p className="content-assignment-label">Your assignment</p>
      <p className="content-assignment-value">
        {loading
          ? 'Loading…'
          : hasAssignment
            ? `${profileGrade} · ${profileSubject}`
            : 'Not set'}
      </p>
      {assignmentError && <p className="portal-message error">{assignmentError}</p>}
    </div>
  );
}
