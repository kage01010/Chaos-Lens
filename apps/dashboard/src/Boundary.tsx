import { Component, type ReactNode } from 'react'
export class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <section role="alert" className="panel project-fields">
        <h2>CL-1099 · This view could not render</h2>
        <p>
          The dashboard encountered unexpected data. Rendering does not modify saved results. Check
          history before starting another run.
        </p>
        <div className="row">
          <button onClick={() => this.setState({ failed: false })}>Reload view</button>
          <a href="#projects">Open projects</a>
        </div>
      </section>
    ) : (
      this.props.children
    )
  }
}
