import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painel",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default function PainelRoot({ children }: { children: React.ReactNode }) {
  return <div className="admin-shell">{children}</div>;
}
