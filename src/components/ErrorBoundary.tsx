import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Vespera ErrorBoundary:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#0B0B0D] text-[#F4EFE6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#F4EFE6]/15 bg-[#121216] p-8 md:p-10 text-center">
            <p className="text-xs font-mono text-[#D4AF6A] tracking-[0.2em] uppercase mb-3">
              Application Recovery
            </p>
            <h1 className="font-display text-3xl text-[#F4EFE6] mb-3">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#A39E93] leading-relaxed mb-6 break-words">
              {this.state.message.slice(0, 220)}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-sm font-medium hover:bg-[#E2C48A] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reload Vespera
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
