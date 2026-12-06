"use client";

import { lazy, Suspense, type ComponentProps } from "react";

import LoadingSkeleton from "../shared/LoadingSkeleton";
import PreviewErrorBoundary from "../shared/PreviewErrorBoundary";

// The preview pulls in three.js (~130 KB gzipped). Loading it here, when a
// preview first renders, keeps three out of the profile and character pages'
// own JavaScript.
const SkinMannequinPreview3d = lazy(() => import("./SkinMannequinPreview3d"));

export default function SkinMannequinPreview(props: ComponentProps<typeof SkinMannequinPreview3d>) {
  return (
    <PreviewErrorBoundary className={props.className}>
      <Suspense
        fallback={
          <div
            className={`relative overflow-hidden bg-[color-mix(in_srgb,var(--tfmc-forest)_70%,black)] ${props.className ?? ""}`}
          >
            {props.source ? (
              <LoadingSkeleton
                variant="model"
                label="Loading skin preview…"
                className="absolute inset-0"
                decorative={props.decorative}
              />
            ) : null}
          </div>
        }
      >
        <SkinMannequinPreview3d {...props} />
      </Suspense>
    </PreviewErrorBoundary>
  );
}
