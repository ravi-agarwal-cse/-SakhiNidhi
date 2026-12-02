import React from 'react';
import { AlertTriangle, RefreshCw, Home, ChevronDown, ChevronUp } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error: error instanceof Error ? error : new Error(String(error))
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
    try {
      if (typeof this.setState === 'function') {
        this.setState({ errorInfo });
      }
    } catch {}
    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo);
      } catch (err) {
        console.warn('ErrorBoundary onError callback threw:', err);
      }
    }
  }

  handleRetry = () => {
    this.setState((prev) => ({
      ...prev,
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false
    }));
    if (this.props.onRetry) {
      try {
        this.props.onRetry();
      } catch {}
    }
  };

  handleGoHome = () => {
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  toggleDetails = () => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  render() {
    if (this.state.hasError) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback(this.state.error, this.handleRetry);
      }
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4 sm:p-6 text-[#0F172A]" role="alert">
          <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-emerald-900/10 text-center">
            {/* Warning Badge themed with Warm Gold / Amber #E8892B */}
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-[#E8892B] flex items-center justify-center mx-auto mb-4 shadow-sm">
              <AlertTriangle className="w-9 h-9" />
            </div>

            {/* Bilingual Header with Emerald Green #165A3E */}
            <h2 className="text-xl sm:text-2xl font-black text-[#165A3E] mb-1">
              कुछ गलत हो गया (Something went wrong)
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-slate-500 mb-2">
              तकनीकी समस्या आई है
            </p>

            <p className="text-sm text-slate-600 mb-6 font-medium">
              चिंता न करें, आपका स्थानीय डेटा सुरक्षित है। कृपया पुनः प्रयास करें।
              <br />
              <span className="text-xs text-slate-400">Your local data is safe. Please try reloading the page.</span>
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-5">
              <button
                type="button"
                onClick={this.handleRetry}
                className="flex-1 flex items-center justify-center gap-2 bg-[#165A3E] hover:bg-[#124933] text-white font-bold py-3 px-5 rounded-2xl shadow-md transition-all active:scale-95 cursor-pointer text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                <span>पुनः प्रयास करें (Try Again)</span>
              </button>

              <button
                type="button"
                onClick={this.handleGoHome}
                className="flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 px-5 rounded-2xl transition-all active:scale-95 cursor-pointer text-sm"
              >
                <Home className="w-4 h-4" />
                <span>मुख्य पृष्ठ (Home)</span>
              </button>
            </div>

            {/* Expandable Technical Details */}
            <div className="border-t border-slate-100 pt-3 text-left">
              <button
                type="button"
                onClick={this.toggleDetails}
                className="w-full flex items-center justify-between text-xs text-slate-500 font-bold hover:text-slate-700 transition-colors py-1 cursor-pointer"
              >
                <span>तकनीकी विवरण (Technical Details)</span>
                {this.state.showDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {this.state.showDetails && (
                <div className="mt-2 bg-slate-900 text-emerald-300 p-3 rounded-xl text-[11px] font-mono overflow-x-auto max-h-48 whitespace-pre-wrap select-all">
                  <p className="font-bold text-amber-400 mb-1">{this.state.error?.toString()}</p>
                  <p className="text-slate-400 text-[10px]">{this.state.errorInfo?.componentStack}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children || null;
  }
}

export default ErrorBoundary;
