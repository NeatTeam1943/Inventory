import { Component, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { checkVersion } from '../lib/version';

// Without this, an error in one page takes down the whole site: a white screen, where even
// the browser's back button does nothing, because the part that listens to it is gone (issue 80).
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: unknown) { return { error: error instanceof Error ? error : new Error(String(error)) }; }
  componentDidCatch() { checkVersion(); }   // an old copy of the site is a common reason
  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });   // went to another page
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="center" role="alert">
        <h1>הדף לא נפתח</h1>
        <p className="muted">משהו השתבש. בדרך כלל זו בעיית אינטרנט, או שהאתר התעדכן בדיוק עכשיו. רענון אמור לפתור את זה.</p>
        <p className="muted" dir="auto"><small>{error.message}</small></p>
        <button className="primary" onClick={() => window.location.reload()}>רענון</button>
      </div>
    );
  }
}

/** For the pages: the menu stays, and going to another page (or back) clears the error. */
export function PageBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary resetKey={useLocation().key}>{children}</ErrorBoundary>;
}
