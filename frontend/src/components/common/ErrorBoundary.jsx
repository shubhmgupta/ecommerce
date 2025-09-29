import React from 'react'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, key: 0 }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught error:', error, info)
  }

  reset = () => {
    // bump key to force remount children
    this.setState({ hasError: false, error: null, key: this.state.key + 1 })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-white rounded shadow text-center">
          <h3 className="text-lg font-semibold text-red-600">Something went wrong</h3>
          <p className="text-sm text-gray-600 mt-2">An unexpected error occurred while rendering this component.</p>
          <div className="mt-4">
            <button onClick={this.reset} className="px-4 py-2 bg-blue-600 text-white rounded">Try again</button>
          </div>
        </div>
      )
    }

    // key allows reset/remount
    return <React.Fragment key={this.state.key}>{this.props.children}</React.Fragment>
  }
}

export default ErrorBoundary
