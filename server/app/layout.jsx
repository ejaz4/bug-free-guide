import "./globals.css";

export const metadata = { title: "Solana Swipe EPOS" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
