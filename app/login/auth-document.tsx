import { Noto_Sans } from "next/font/google";
import type { ReactNode } from "react";

const notoSans = Noto_Sans({
  variable: "--font-noto-sans",
  subsets: ["latin"],
});

export default function AuthDocument({ children }: { children: ReactNode }) {
  return <div className={notoSans.variable}>{children}</div>;
}
