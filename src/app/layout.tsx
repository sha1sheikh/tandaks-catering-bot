export const metadata = {
  title: "Tandak's Catering Bot",
  description: 'WhatsApp booking bot for Tandak\'s Catering',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
