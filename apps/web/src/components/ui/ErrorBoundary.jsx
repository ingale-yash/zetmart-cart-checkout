import { Component } from 'react';
import { StatusView } from './StatusView.jsx';

/** Last line of defence: renders a friendly fallback instead of a blank page. */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container page">
          <StatusView
            tone="error"
            title="Something went wrong"
            description="An unexpected error occurred while showing this page. Please reload and try again."
            action={{ label: 'Reload page', onClick: () => window.location.reload() }}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
