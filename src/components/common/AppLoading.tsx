/** Skeleton of the dashboard shell, shown while the session is checked. */
export function AppLoading() {
  return (
    <div className="app-skel" role="status" aria-live="polite" aria-label="Loading">
      <aside className="app-skel__side">
        <div className="skeleton" style={{ height: 28, width: "70%" }} />
        <div className="skeleton" style={{ height: 56, marginTop: 24 }} />
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="skeleton" style={{ height: 34, marginTop: 10 }} />
        ))}
      </aside>
      <div className="app-skel__main">
        <div className="skeleton" style={{ height: 44, maxWidth: 420 }} />
        <div className="app-skel__cards">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 110 }} />
          ))}
        </div>
        <div className="skeleton" style={{ height: 280, marginTop: 20 }} />
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
