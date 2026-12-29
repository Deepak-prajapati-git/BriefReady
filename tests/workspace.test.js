import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, briefMarkdown, questionsMessage, gmailCompose, titleFor, emailText, importedMessage } from '../src/workspace.js';

test('new work starts with no invented title', () => {
  assert.equal(titleFor(fresh()), 'Untitled request');
  assert.equal(titleFor({...fresh(),title:'  Launch  '}), 'Launch');
});
test('Markdown reflects edited fields and checklist', () => {
  const {result} = fresh('We need a website for our bakery.');
  result.brief.budget = 'Agreed $900';
  result.checklist = [{text:'Homepage',checked:true}];
  const md = briefMarkdown(result,'Bakery');
  assert.match(md, /# Bakery/);
  assert.match(md, /Agreed \$900/);
  assert.match(md, /- \[x\] Homepage/);
});
test('Gmail handoff encodes the current draft without sending it', () => {
  const url = new URL(gmailCompose({to:'client@example.com',subject:'Review & scope',body:'Hi!\nA & B'}));
  assert.equal(url.origin, 'https://mail.google.com');
  assert.equal(url.searchParams.get('to'), 'client@example.com');
  assert.equal(url.searchParams.get('su'), 'Review & scope');
  assert.equal(url.searchParams.get('body'), 'Hi!\nA & B');
});
test('question message groups priorities and handles an empty selection', () => {
  assert.match(questionsMessage([{priority:'High',question:'When?'}]), /High priority\n• When\?/);
  assert.match(questionsMessage([]), /details we need/);
});
test('email import reads plain text and transfer encodings', () => {
  assert.equal(emailText('A plain request'), 'A plain request');
  assert.equal(emailText('Content-Type: text/plain\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nHello=20there',true),'Hello there');
  assert.equal(emailText('Content-Type: text/plain\nContent-Transfer-Encoding: base64\n\nSGVsbG8=',true),'Hello');
  assert.equal(emailText('Content-Type: multipart/alternative; boundary="abc"\n\n--abc\nContent-Type: text/plain\n\nHello\n--abc--',true),'Hello');
  assert.throws(() => emailText('Content-Type: text/html\n\n<p>Hello</p>',true));
});
test('imported messages retain their subject, sender and body', () => {
  const m = importedMessage('From: Client <client@example.com>\nSubject: Website request\nContent-Type: text/plain\n\nPlease build a website.','request.eml','1','2026-01-01');
  assert.equal(m.subject,'Website request');
  assert.equal(m.from,'Client <client@example.com>');
  assert.equal(m.body,'Please build a website.');
  assert.equal(m.read,false);
});
