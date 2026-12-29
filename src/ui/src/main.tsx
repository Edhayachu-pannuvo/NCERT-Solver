import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

class ErrorBoundary extends React.Component<
    { children: React.ReactNode },
    { hasError: boolean; message: string }
> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, message: '' };
    }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, message: error?.message || 'Unexpected UI error' };
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-[#FFF8EF] text-[#1B1F3B] flex items-center justify-center p-6">
                    <div className="max-w-md w-full tactile-card p-8 text-center flex flex-col gap-4">
                        <h1 className="font-display text-3xl">Something went wrong</h1>
                        <p className="text-sm font-bold text-[#565B7A]">{this.state.message}</p>
                        <button
                            onClick={() => window.location.reload()}
                            className="tactile-btn-primary h-12 px-6 cursor-pointer"
                        >
                            Reload NCERT Solver
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <ErrorBoundary>
            <App />
        </ErrorBoundary>
    </React.StrictMode>,
)
