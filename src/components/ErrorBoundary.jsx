import { Component } from 'react';
import { ErrorState } from './States';

export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[Cedi Eye] render error', error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorState
          className="my-10"
          title="This part of the page hit a problem"
          message="The rest of Cedi Eye still works. Try again, or go back to the market."
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
