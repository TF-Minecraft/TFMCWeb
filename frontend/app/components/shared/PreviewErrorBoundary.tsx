"use client";

import { Component, type ReactNode } from "react";

type Props = { className?: string; children: ReactNode };

/**
 * Keeps a lazily loaded 3D preview's failure inside the preview. If its chunk
 * cannot load (a dropped connection, or a deploy that removed the old chunk
 * while the page was open), the error would otherwise unmount the form around
 * it and lose the player's edits.
 */
export default class PreviewErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="status"
        className={`flex items-center justify-center rounded-sm border border-[color-mix(in_srgb,var(--tfmc-cream)_18%,transparent)] px-4 py-8 text-center text-sm text-[var(--tfmc-mist)] ${this.props.className ?? ""}`}
      >
        The preview could not load. Reload the page to try again.
      </div>
    );
  }
}
