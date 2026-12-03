"use client";

import LoadingSkeleton from "@/app/components/shared/LoadingSkeleton";
import { useEffect, useState } from "react";

import AdminColumn from "../../components/admin/AdminColumn";
import RedditAdEditor from "../../components/admin/RedditAdEditor";
import { StaffGateMessage, gateKind, type GateKind } from "../../components/admin/StaffGate";
import { getRedditAd, type RedditAd } from "../../../lib/admin/redditAd";

export default function AdminRedditPage() {
  const [gate, setGate] = useState<GateKind | "loading" | "ready">("loading");
  const [ad, setAd] = useState<RedditAd | null>(null);

  useEffect(() => {
    let live = true;
    getRedditAd()
      .then((loaded) => {
        if (!live) return;
        setAd(loaded);
        setGate("ready");
      })
      .catch((err) => live && setGate(gateKind(err)));
    return () => {
      live = false;
    };
  }, []);

  return (
    <AdminColumn>
      {gate === "loading" ? (
        <LoadingSkeleton variant="form" className="mt-6" />
      ) : gate === "ready" && ad ? (
        <RedditAdEditor initial={ad} />
      ) : (
        <StaffGateMessage kind={gate === "ready" ? "error" : gate} />
      )}
    </AdminColumn>
  );
}
