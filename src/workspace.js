import { analyze, fields, samples } from './engine.js';
export const storageKey = 'briefready.workspace.v1';
export function fresh(text = '') {
  return { input: text, result: analyze(text), title: '' };
}
export function initial() {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey));
    if (s?.result && Array.isArray(s.result.items) && s.result.brief && Array.isArray(s.result.checklist) && Array.isArray(s.result.questions))
      return { ...s, title: s.title || '', saved: Array.isArray(s.saved) ? s.saved : [], inbox: Array.isArray(s.inbox) ? s.inbox : [] };
  } catch {}
  return { ...fresh(samples[0].text), saved: [], inbox: [] };
}
export function briefMarkdown(result, title) {
  return '# ' + (title.trim() || 'Project brief') + '\n\n' +
    fields.map(([key, label]) => '## ' + label + '\n' + result.brief[key]).join('\n\n') +
    '\n\n## Deliverables checklist\n' + result.checklist.map(c => '- [' + (c.checked ? 'x' : ' ') + '] ' + c.text).join('\n');
}
export function questionsMessage(questions) {
  const groups = ['High','Medium','Low'].map(p => {
    const qs = questions.filter(q => q.priority === p);
    return qs.length ? p + ' priority\n' + qs.map(q => '• ' + q.question).join('\n') : '';
  }).filter(Boolean);
  return groups.length ? 'Hi! Thanks for sharing your request. Could you help clarify a few details?\n\n' + groups.join('\n\n') + '\n\nThank you!' : 'Hi! Thanks for sharing your request. We have the details we need for the next step.';
}
export function gmailCompose({to, subject, body}) {
  const params = new URLSearchParams({view: 'cm', fs: '1', to: to.trim(), su: subject, body});
  return 'https://mail.google.com/mail/?' + params.toString();
}
export function titleFor(work) {
  if (work.title?.trim()) return work.title.trim();
  const deliverable = work.result.items.find(i => i.status === 'Confirmed' && i.category === 'Deliverable');
  return deliverable ? deliverable.quote.charAt(0).toUpperCase() + deliverable.quote.slice(1) : 'Untitled request';
}
// Read a plain-text request or the text/plain body of a downloaded email.
export function emailText(raw, isEmail = false) {
  if (!isEmail) return raw;
  const normalized = raw.replace(/\r\n/g,'\n');
  const split = normalized.indexOf('\n\n');
  if (split < 0) throw new Error('This email has no readable message body.');
  const headers = normalized.slice(0,split);
  let body = normalized.slice(split+2);
  const boundary = headers.match(/boundary\s*=\s*(?:"([^"]+)"|([^;\s]+))/i);
  let partHeaders = headers;
  if (boundary) {
    const parts = body.split('--'+(boundary[1] || boundary[2]));
    const plain = parts.find(p => /^\s*content-type:\s*text\/plain\b/im.test(p));
    if (!plain) throw new Error('No plain-text message was found in this email.');
    const part = plain.trimStart();
    const index = part.indexOf('\n\n');
    if (index < 0) throw new Error('This email has no readable message body.');
    partHeaders = part.slice(0,index);
    body = part.slice(index+2).replace(/\n$/, '');
  } else if (!/^content-type:\s*text\/plain\b/im.test(headers) && /^content-type:/im.test(headers)) {
    throw new Error('This email does not contain a supported plain-text body.');
  }
  const charset = partHeaders.match(/charset\s*=\s*"?([^";\s]+)/i)?.[1] || 'utf-8';
  const decoder = new TextDecoder(charset);
  if (/content-transfer-encoding:\s*base64/i.test(partHeaders)) {
    const bytes = Uint8Array.from(atob(body.replace(/\s/g,'')), c => c.charCodeAt(0));
    return decoder.decode(bytes);
  }
  if (/content-transfer-encoding:\s*quoted-printable/i.test(partHeaders)) {
    const decoded = body.replace(/=\n/g,'');
    const bytes = [];
    for (let i=0;i<decoded.length;i++) {
      if (decoded[i]==='=' && /^[0-9a-f]{2}$/i.test(decoded.slice(i+1,i+3))) {
        bytes.push(parseInt(decoded.slice(i+1,i+3),16)); i+=2;
      } else {
        bytes.push(...new TextEncoder().encode(decoded[i]));
      }
    }
    return decoder.decode(new Uint8Array(bytes));
  }
  return body;
}
export function importedMessage(raw, filename, id, now = new Date().toISOString()) {
  const headers = raw.replace(/\r\n/g,'\n').split('\n\n')[0].replace(/\n[ \t]+/g,' ');
  const header = name => headers.match(new RegExp('^'+name+':\\s*(.*)$','im'))?.[1]?.trim() || '';
  const body = emailText(raw,true);
  if (!body.trim()) throw new Error('The message is empty.');
  return {id, subject:header('Subject') || filename.replace(/\.eml$/i,''), from:header('From') || 'Unknown sender', body, importedAt:now, read:false};
}
