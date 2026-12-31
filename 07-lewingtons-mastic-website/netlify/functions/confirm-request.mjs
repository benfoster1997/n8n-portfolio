// Emails the customer: "We've received your request."
//
// Netlify runs this by itself when someone sends the form and its spam filter has let the request through.
// The email goes out through Resend (resend.com), and only once a key from there is saved in Netlify as
// RESEND_API_KEY: step 5 of GO-LIVE.md. Without the key nothing is sent and the form works as before.
// Netlify has already saved the request by the time this runs, so a fault here cannot lose one.
import { createHash } from 'node:crypto';
import business from '../../business.json' with { type: 'json' };

const name = 'Lewingtons Mastic';
const live = 'https://www.lewingtonsmastic.com';

/** The words. Nothing the visitor typed is ever repeated here, or strangers could use the form to send messages. */
function words(site) {
  // Change only the words between the quote marks. ${business.phone} is filled in from business.json.
  // The marks are double, so that an apostrophe typed on a keyboard does no harm
  const subject = "We’ve received your request for a quotation";
  const preview = "We’ll reply to this address. Drawings or a specification to send? Just reply to this email.";
  const thanks = "Thank you. We’ve received your request.";
  const reply = `We’ll reply to you at this email address. If it can’t wait, call ${business.phone}.`;
  const ask = "These help us price the work. If you haven’t sent them yet, just reply to this email with what you have, and we’ll ask if anything is missing:";
  const send = [
    "Drawings that show the joints",
    "The specification, with any named sealants and colours",
    "A bill of quantities, a joint schedule, or approximate lengths and widths",
    "Programme dates and phasing",
    "Access and working hours",
    "The asbestos survey, for older buildings",
  ];
  const trade = "Specialist mastic and sealant contractors";
  const why = "This is an automatic email. It was sent because this address was typed into the form on our website. If that wasn’t you, please ignore it.";

  // The same words twice: first plain, then styled. Change them above, not here
  const text = `${thanks}

${reply}

${ask}

${send.map((x) => `- ${x}`).join('\n')}

${name}
${trade}
${business.phone}
${business.email}

${why}
Privacy notice: ${site}/privacy
${business.legalLine}
`;

  const safe = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const p = 'margin:0 0 16px;font-size:16px;line-height:1.55';
  const link = (href, label) => `<a href="${safe(href)}" class="l" style="color:#7a5f17">${safe(label)}</a>`;
  const tel = link(`tel:${business.phoneInternational}`, business.phone);
  // Tables and styles on every line, because Outlook ignores most of what web pages use
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${safe(subject)}</title>
<style>
@media (prefers-color-scheme: dark) {
  .b { background: #0b0b0b !important }
  .c { background: #1c1b19 !important; color: #ffffff !important }
  .f { color: #dad6cc !important }
  .l { color: #d9b75a !important }
}
</style>
</head>
<body class="b" style="margin:0;padding:0;background:#efede8">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden">${safe(preview)}</div>
<table role="presentation" class="b" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#efede8" style="background:#efede8"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;font-family:Arial,Helvetica,sans-serif">
<tr><td bgcolor="#141414" style="background:#141414;border-bottom:5px solid #b28e2d;padding:22px 28px;color:#ffffff;font-size:21px;line-height:1.3;font-weight:bold">${name}</td></tr>
<tr><td class="c" bgcolor="#ffffff" style="background:#ffffff;color:#1c1b19;padding:30px 28px 22px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3">${safe(thanks)}</h1>
<p style="${p}">${safe(reply).replace(business.phone, tel)}</p>
<p style="${p}">${safe(ask)}</p>
<ul style="margin:0 0 22px 25px;padding:0;font-size:16px;line-height:1.5">
${send.map((x) => `<li style="margin:0 0 7px">${safe(x)}</li>`).join('\n')}
</ul>
<p style="${p}"><strong>${name}</strong><br>${safe(trade)}<br>${tel}<br>${link(`mailto:${business.email}`, business.email)}</p>
</td></tr>
<tr><td class="f" style="padding:18px 28px;color:#57534a;font-size:13px;line-height:1.55">${safe(why)}<br>${link(`${site}/privacy`, 'Privacy notice')}<br><br>${safe(business.legalLine)}</td></tr>
</table>
</td></tr></table>
</body>
</html>
`;
  return { subject, text, html };
}

/** Sends the email. Logs what happened, but never who to: customers' details stay out of the logs. */
async function confirm(data) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return console.log('Automatic email: not switched on. RESEND_API_KEY is missing, or the site has not been published since it was saved.');

  // One plain address and nothing else. A list, or a name with a hidden line break, could reach other people
  const to = String(data?.email ?? '').trim();
  if (to.length > 254 || !/^[^\s@,;:<>()[\]\\"]+@[^\s@,;:<>()[\]\\"]+\.[^\s@,;:<>()[\]\\"]+$/.test(to)) return console.log('Automatic email: not sent, because the form did not hold one plain email address.');

  // A test copy, at an address ending in .netlify.app, uses Resend's test sender. That one can only write to
  // the email address of whoever opened the Resend account. The real site sends as the company
  const site = process.env.URL || live;
  const from = new URL(site).hostname.endsWith('.netlify.app') ? 'onboarding@resend.dev' : business.email;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      // Resend sends only one email a day for the same code, so the form is little use for filling a stranger's inbox.
      // What follows a + is left out, because name+1@ and name+2@ reach the same person
      'Idempotency-Key': `request-received-${createHash('sha256').update(`${from} ${to.toLowerCase().replace(/\+.*@/, '@')}`).digest('hex')}`,
    },
    body: JSON.stringify({
      from: `${name} <${from}>`,
      to: [to],
      reply_to: business.email,
      ...words(site),
      // Tells other people's out-of-office replies not to answer
      headers: { 'Auto-Submitted': 'auto-replied', 'X-Auto-Response-Suppress': 'All' },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (response.ok) return console.log('Automatic email: handed to Resend. Each address gets one a day.');
  if (response.status === 409) return console.log('Automatic email: not sent again. This address has had one today.');
  // Only the short name of the fault: the longer message can hold somebody's email address
  const fault = String((await response.json().catch(() => null))?.name ?? 'no reason').replace(/\W/g, '_').slice(0, 40);
  console.error(`Automatic email: not sent. Resend answered ${response.status} (${fault}). Step 5 of GO-LIVE.md says what that means.`);
}

export default {
  async formSubmitted(event) {
    try { await confirm(event.data); } catch (error) { console.error(`Automatic email: not sent. ${error?.name || 'Unknown fault'}.`); }
  },
};
