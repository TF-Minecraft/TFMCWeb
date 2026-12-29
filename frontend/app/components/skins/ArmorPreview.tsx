"use client";

import { lazy, Suspense, type ComponentProps } from "react";

import LoadingSkeleton from "../shared/LoadingSkeleton";
import PreviewErrorBoundary from "../shared/PreviewErrorBoundary";

// The preview pulls in three.js (~130 KB gzipped); see ModelPreview.
const ArmorPreview3d = lazy(() => import("./ArmorPreview3d"));

export default function ArmorPreview(props: ComponentProps<typeof ArmorPreview3d>) {
  return (
    <PreviewErrorBoundary className={props.className}>
      <Suspense
        fallback={
          <div
            className={`relative ${props.stage ? "h-full" : (props.canvasClassName ?? "h-[240px]")} ${props.className ?? ""}`}
          >
            <LoadingSkeleton variant="model" label="Loading preview…" className="absolute inset-0" />
          </div>
        }
      >
        <ArmorPreview3d {...props} />
      </Suspense>
    </PreviewErrorBoundary>
  );
}
