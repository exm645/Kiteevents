import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
  copied: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '', copied: false };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      message: error.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Jashnika Events ErrorBoundary:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '', copied: false });
    window.location.reload();
  };

  handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(this.state.message);
      this.setState({ copied: true });
      window.setTimeout(() => this.setState({ copied: false }), 2000);
    } catch {
      this.setState({ copied: false });
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#0B0A09] text-[#FAF5EE] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#FAF5EE]/15 bg-[#141210] p-8 md:p-10 text-center">
            <p className="text-xs font-mono text-[#E9B95C] tracking-[0.2em] uppercase mb-3">
              Application Recovery
            </p>
            <h1 className="font-display text-3xl text-[#FAF5EE] mb-3">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#B8ADA0] leading-relaxed mb-6 break-words">
              {this.state.message.slice(0, 260)}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 bg-[#E9B95C] text-[#0B0A09] px-6 py-2.5 text-sm font-medium hover:bg-[#F4CB78] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reload Jashnika Events
              </button>
              <button
                type="button"
                onClick={this.handleCopy}
                className="border border-[#FAF5EE]/20 text-[#FAF5EE] px-5 py-2.5 text-sm hover:border-[#E9B95C] hover:text-[#E9B95C] transition-colors whitespace-nowrap cursor-pointer"
              >
                {this.state.copied ? 'Copied' : 'Copy Error'}
              </button>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
