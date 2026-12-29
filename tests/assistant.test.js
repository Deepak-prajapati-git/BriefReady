import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceAnswer, modelPrompt } from '../src/assistant.js';
test('source search returns only passages from the message', () => {
  const text = 'We need a website. Our budget is $2,000. Launch by March 15.';
  const a = sourceAnswer(text,'What is the budget?');
  assert.deepEqual(a.quotes,['Our budget is $2,000.']);
  assert.ok(a.quotes.every(q => text.includes(q)));
});
test('unknown answers and review gaps are explicit', () => {
  assert.equal(sourceAnswer('We need a website.','What is the logo color?').quotes.length,0);
  assert.ok(sourceAnswer('We need a website.','What details are missing?').quotes.some(q => q.includes('Not stated')));
});
test('model prompt contains the message and question', () => {
  const prompt = modelPrompt('Budget $100','What is the budget?');
  assert.ok(prompt.includes('Budget $100'));
  assert.ok(prompt.includes('What is the budget?'));
});
