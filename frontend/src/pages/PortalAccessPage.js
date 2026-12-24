function PortalAccessPage({ portal, isSignedIn, onSignIn }) {
  return (
    <main className="workspace content-width">
      <div className="empty-state">
        <h2>{isSignedIn ? "This portal is not available to your account." : `Sign in to your ${portal} portal`}</h2>
        {!isSignedIn && <p>Use an approved account to access this workspace.</p>}
        {!isSignedIn && <button className="button button-dark" onClick={onSignIn}>Sign in <span>↗</span></button>}
      </div>
    </main>
  );
}

export default PortalAccessPage;
