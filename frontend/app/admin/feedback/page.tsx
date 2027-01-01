"use client";

import { useEffect, useState } from "react";

import AdminColumn from "@/app/components/admin/AdminColumn";
import FeedbackInbox from "@/app/components/admin/FeedbackInbox";
import { StaffGateMessage, gateKind, type GateKind } from "@/app/components/admin/StaffGate";
import LoadingSkeleton from "@/app/components/shared/LoadingSkeleton";
import { listInbox, type InboxRow } from "@/lib/feedback/api";

export default function AdminFeedbackPage() {
  const [gate, setGate] = useState<GateKind | "loading" | "ready">("loading");
  const [rows, setRows] = useState<InboxRow[]>([]);

  useEffect(() => {
    let live = true;
    listInbox(false)
      .then((found) => {
        if (!live) return;
        setRows(found);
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
        <LoadingSkeleton variant="table" className="mt-6" />
      ) : gate === "ready" ? (
        <FeedbackInbox initial={rows} />
      ) : (
        <StaffGateMessage kind={gate} />
      )}
    </AdminColumn>
  );
}
