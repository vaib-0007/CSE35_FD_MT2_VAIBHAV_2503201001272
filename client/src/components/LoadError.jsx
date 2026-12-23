export default function LoadError({ message, onRetry }) {
  return (
    <div className="empty-state error-state" role="alert">
      <p className="eyebrow">Connection error</p>
      <h1>Unable to load store data</h1>
      <p className="muted">{message}</p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
