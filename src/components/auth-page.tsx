import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { people, visitor } from "@/lib/api";
import { getT } from "@/lib/prefs-server";
import { TopBar } from "./ui";

export const authTitle = (title: string) => async (): Promise<Metadata> => ({ title: (await getT())(title), robots: { index: false }, referrer: "no-referrer" });

/** The frame of the customer's sign-in pages. Someone who is already in goes to their profile. */
export async function AuthPage({ title, about, open, children }: { title: string; about?: string; open?: boolean; children: ReactNode }) {
  const t = await getT();
  if (!people()) notFound();
  if (!open && (await visitor())?.email) redirect("/account");
  return (
    <>
      <TopBar title={t(title)} back="/account" />
      <main className="page auth">
        <img src="/icon.svg" alt="" width="64" height="64" />
        {about && <p className="soft">{t(about)}</p>}
        {children}
      </main>
    </>
  );
}
