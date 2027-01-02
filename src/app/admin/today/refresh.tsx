"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Keeps the figures of an open page current. */
export function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => document.hidden || router.refresh(), 30000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
