import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in React tree:', error, errorInfo);
  }

  public handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 text-text">
          <div className="max-w-md w-full p-8 rounded-xl bg-surface shadow-pop text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-pill bg-status-danger-bg text-status-danger flex items-center justify-center mb-4">
              <AlertTriangle className="w-7 h-7" aria-hidden="true" />
            </div>
            <h2 className="text-[24px] leading-[32px] font-normal tracking-[-0.015em] text-text mb-2">
              Something went wrong
            </h2>
            <p className="text-[14px] leading-[22px] text-muted mb-6">
              An unexpected display error occurred. Please refresh the page to restore your session.
            </p>
            {this.state.error?.message && (
              <div className="w-full text-left p-3.5 mb-6 bg-surface-raised border border-border rounded-lg text-[12px] font-mono text-muted overflow-x-auto">
                {this.state.error.message}
              </div>
            )}
            <Button
              onClick={this.handleReload}
              icon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
              className="w-full"
            >
              Reload Page
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
