"use client";

import { lazy, Suspense, type ComponentProps } from "react";

import LoadingSkeleton from "../shared/LoadingSkeleton";
import PreviewErrorBoundary from "../shared/PreviewErrorBoundary";

export type { FlatFrameId, FlatFrames, FrameModels, GunModels } from "./ModelPreview3d";

// The preview pulls in three.js (~130 KB gzipped). Loading it here, when a
// preview first renders, keeps three out of the JavaScript of every page that
// only might show one (profile, character editors, drinks).
const ModelPreview3d = lazy(() => import("./ModelPreview3d"));

export default function ModelPreview(props: ComponentProps<typeof ModelPreview3d>) {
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
        <ModelPreview3d {...props} />
      </Suspense>
    </PreviewErrorBoundary>
  );
}
