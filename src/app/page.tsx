export default function Home() {
  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
      <h1>Tandak&apos;s Catering Bot</h1>
      <p>WhatsApp booking bot is running.</p>
      <ul>
        <li><code>POST /api/webhook/whatsapp</code> — Twilio webhook</li>
        <li><code>GET  /api/menu</code> — Public menu</li>
        <li><code>GET  /api/bookings</code> — Bookings (admin, requires secret)</li>
      </ul>
    </main>
  );
}
