import { useEffect, useState } from 'react';

export const reviewFields = [
  ['observations', 'Observations', 4000],
  ['recommendations', 'Recommendations', 4000],
  ['follow_up', 'Follow-up', 2000],
];

export function useResource(load) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    setResult({});
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ error });
      },
    );
    return () => controller.abort();
  }, [load, revision]);

  return {
    ...result,
    reload: () => setRevision((current) => current + 1),
  };
}

export function ResourceStatus({ resource, loading }) {
  if (resource.error) {
    return (
      <div className="notice" role="alert">
        <p>{resource.error.message}</p>
        <button type="button" className="secondary" onClick={resource.reload}>Try again</button>
      </div>
    );
  }
  if (resource.data === undefined) return <p role="status" className="muted">{loading}</p>;
  return null;
}

export function formatDate(value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.valueOf())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : '';
}

export function caseStatus(value) {
  const labels = {
    pending_assignment: 'Waiting for assignment',
    assigned: 'Assigned',
    in_review: 'In review',
    reviewed: 'Review complete',
    withdrawn: 'Withdrawn',
  };
  return labels[value] ?? 'Status unavailable';
}

export function CaseStatus({ value }) {
  return <span className="status-label" data-state={value}>{caseStatus(value)}</span>;
}
