import type { ReactNode } from "react";

export const metadata = {
  title: "Quote Aggregator",
  description: "Internal staff tool for comparing insurer quotes",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
