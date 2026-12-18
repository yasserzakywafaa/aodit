import { Component, type ErrorInfo, type ReactNode } from "react";

import { ErrorFallback, type ErrorFallbackVariant } from "./ErrorFallback";

interface ErrorBoundaryProps {
  children?: ReactNode;
  /** "page": a full message with Reload/Home; "section": one line with Try again. */
  variant?: ErrorFallbackVariant;
  /** A new value clears the error (e.g. the path, so another page renders again). */
  resetKey?: unknown;
}

interface ErrorBoundaryState {
  error: Error | null;
  resetKey: unknown;
}

/**
 * Keeps a crash inside the part of the page that broke: the rest of the page
 * (header, footer, other sections) stays usable and the visitor sees a
 * friendly message, never a stack trace.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  static getDerivedStateFromProps(
    props: ErrorBoundaryProps,
    state: ErrorBoundaryState,
  ): Partial<ErrorBoundaryState> | null {
    return Object.is(props.resetKey, state.resetKey)
      ? null
      : { error: null, resetKey: props.resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  private retry = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    return <ErrorFallback variant={this.props.variant} onRetry={this.retry} />;
  }
}
