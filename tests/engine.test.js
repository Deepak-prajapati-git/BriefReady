import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, isVerified, samples, fields } from '../src/engine.js';

const cases = [
  '',
  'Need website ASAP',
  samples[0].text,
  samples[1].text,
  samples[2].text,
  'Hello! We need a landing page by Jan 15. Budget $1,200. We will provide the photos.',
  'Please build a website without a shopping cart. We have no budget yet.',
  'We need a mobile app. Maybe a booking system would be nice. Please reply when you can.'
];
for (const [index, text] of cases.entries()) {
  test('source integrity and complete output for request '+(index+1), () => {
    const result = analyze(text);
    for (const item of result.items) {
      if (item.status === 'Missing') assert.equal(item.quote, null);
      else assert.ok(isVerified(text, item.quote), JSON.stringify(item));
    }
    for (const [key] of fields) assert.ok(result.brief[key]);
    assert.ok(result.questions.every(q => ['High','Medium','Low'].includes(q.priority)));
  });
}
test('vague requests leave unresolved brief fields blank of assumptions', () => {
  const r = analyze(samples[0].text);
  assert.equal(r.brief.timeline, 'To be confirmed');
  assert.equal(r.brief.budget, 'To be confirmed');
  assert.ok(r.items.some(i => i.status === 'Unclear' && i.quote === 'ASAP'));
});
test('detailed request captures named pages and commercial terms', () => {
  const r = analyze(samples[2].text);
  assert.ok(r.checklist.some(c => c.text === 'Home'));
  assert.equal(r.brief.budget, '$4,500');
  assert.equal(r.brief.timeline, 'by March 15, 2027');
  assert.equal(r.items.filter(i => i.status === 'Missing').length, 0);
});
test('negation and uncertainty do not confirm features', () => {
  for (const text of cases.slice(-2)) {
    assert.ok(!analyze(text).items.some(i => i.status === 'Confirmed' && i.category === 'Feature'));
  }
});
test('quote verification requires exact nonempty substring', () => {
  assert.equal(isVerified('A website', 'website'), true);
  assert.equal(isVerified('A website', 'Website'), false);
  assert.equal(isVerified('A website', ''), false);
});
