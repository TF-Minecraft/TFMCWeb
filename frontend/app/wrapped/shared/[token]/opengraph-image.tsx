import { ImageResponse } from "next/og";

import { figures } from "@/app/components/wrapped/poster";
import { getSharedPage } from "@/lib/wrapped/api";
import { rankLook, RANKS } from "@/lib/wrapped/ranks";

export const alt = "TFMC Wrapped";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

/** The picture Discord shows under a shared link. */
export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const found = await getSharedPage((await params).token).catch(() => null);
  if (!found) return new Response(null, { status: 404 });
  const look = rankLook(found.page);
  const { supporter } = found.page;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 70,
        backgroundColor: "#1a2e24",
        color: "#e8e4d9",
      }}
    >
      <div style={{ display: "flex", fontSize: 32 }}>
        {supporter
          ? `TFMC Wrapped, ${supporter.current ? "" : "former "}${RANKS[supporter.rank].name} supporter`
          : "TFMC Wrapped"}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 52 }}>{found.page.name}</div>
        <div style={{ display: "flex", fontSize: 92, color: look?.accent ?? "#f2b21c" }}>
          {found.page.archetype.title}
        </div>
      </div>
      <div style={{ display: "flex", gap: 60 }}>
        {figures(found.page)
          .slice(0, 4)
          .map((figure) => (
            <div key={figure.label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 52 }}>{figure.value}</div>
              <div style={{ display: "flex", fontSize: 32 }}>{figure.label}</div>
            </div>
          ))}
      </div>
    </div>,
    size,
  );
}
