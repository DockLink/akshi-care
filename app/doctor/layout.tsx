import type { Metadata } from "next";
import { Noto_Sans } from "next/font/google";
import { DoctorDataProvider } from "./doctor-data";

const notoSans = Noto_Sans({
  variable: "--font-noto-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Doctor portal | AKSHI CARE",
  description: "Find patients, manage records, and add follow-ups in the AKSHI CARE doctor portal.",
};

export default function DoctorLayout({ children }: LayoutProps<"/doctor">) {
  return (
    <div className={notoSans.variable}>
      <DoctorDataProvider>{children}</DoctorDataProvider>
    </div>
  );
}
