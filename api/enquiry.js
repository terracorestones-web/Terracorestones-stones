// Homepage enquiry form -> email via Resend. Key is in Vercel env, saved there as "resend".
// ponytail: honeypot only, add rate limiting if spam shows up.
const TO = 'contact@terracorestones.com';
const FROM = process.env.ENQUIRY_FROM || 'Terracore website <onboarding@resend.dev>';
const FIELDS = [
  ['name', 'Name', 100], ['email', 'Email', 150], ['phone', 'WhatsApp or phone', 40],
  ['destination_country', 'Destination country', 80], ['stone', 'Stone or product', 80], ['message', 'Enquiry details', 3000],
];

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ success: false }); }
  let body;
  try { body = req.body; } catch { body = null; }
  if (!body || typeof body !== 'object') return res.status(400).json({ success: false });
  if (body._honey) return res.status(200).json({ success: true });

  const d = {};
  for (const [key, , max] of FIELDS) d[key] = typeof body[key] === 'string' ? body[key].trim().slice(0, max) : '';
  if (!d.name || !d.message || d.phone.replace(/\D/g, '').length < 7 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(d.email)) return res.status(400).json({ success: false });

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY || process.env.resend}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM, to: [TO], reply_to: d.email,
        subject: `Website enquiry from ${d.name.replace(/\s+/g, ' ')}`,
        text: FIELDS.filter(([key]) => d[key]).map(([key, label]) => `${label}: ${d[key]}`).join('\n\n'),
      }),
      signal: AbortSignal.timeout(9000),
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok || !out.id) throw new Error(`Resend ${r.status} ${out.name || ''} ${out.message || ''}`);
    console.log('enquiry sent', out.id);
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('enquiry failed', err.message);
    return res.status(502).json({ success: false });
  }
};
