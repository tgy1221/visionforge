// The next-step email. The address and subject come from the page's own markup; the body lists the last five questions
// the visitor asked here. It has no way to reach the visitor's pasted text, and nothing is sent: their mail app opens.

const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export function mailHref(staticHref, questions = []) {
  const head = String(staticHref).split('&body=')[0];
  const recent = [];
  for (const q of questions.map((x) => String(x).replace(/\s+/g, ' ').trim()).filter(Boolean)) {
    const at = recent.indexOf(q);
    if (at >= 0) recent.splice(at, 1);
    recent.push(q);
  }
  const last = recent.slice(-5).map((q) => q.slice(0, 100));
  const body = [
    'Hi Vision Forge,', '', 'Business name:',
    ...(last.length ? ['Questions I tried on your site:', ...last.map((q) => `- ${q}`)] : []),
    'I can send my menu or price list.', '', 'Thanks!',
  ];
  return `${head}&body=${enc(body.join('\r\n'))}`;
}
