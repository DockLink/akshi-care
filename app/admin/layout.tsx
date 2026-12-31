import type { Metadata } from "next";
import { Noto_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { AdminDataProvider } from "./admin-data";

const notoSans = Noto_Sans({
  variable: "--font-admin-noto-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Admin portal | AKSHI CARE",
  description: "Review patient records and surgery approvals in the AKSHI CARE admin portal.",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className={notoSans.variable}>
      <AdminDataProvider>{children}</AdminDataProvider>
    </div>
  );
}
