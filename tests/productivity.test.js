import test from 'node:test';
import assert from 'node:assert/strict';
import { addressOf, baseSubject, groupThreads, clientProfiles, addVersion, replyDraft, groundedBrief } from '../src/productivity.js';
test('conversations group by sender and normalized subject', () => {
  const messages = [
    {id:'1',from:'Alex <a@example.com>',subject:'Website',body:'Hello',importedAt:'2026-01-01'},
    {id:'2',from:'a@example.com',subject:'Re: Website',body:'Update',importedAt:'2026-01-02',read:true},
    {id:'3',from:'b@example.com',subject:'Website',body:'Other',importedAt:'2026-01-03'}
  ];
  const groups = groupThreads(messages);
  assert.equal(groups.length,2);
  const thread = groups.find(g => g.messages.length===2);
  assert.equal(thread.latest.id,'2');
  assert.equal(thread.unread,1);
  assert.equal(clientProfiles(messages,[{client:'a@example.com',title:'Brief'}]).length,2);
});
test('versions are deduplicated and capped', () => {
  let versions = {};
  const snap = {id:'a',title:'Project',input:'one',result:{},status:'Draft'};
  versions = addVersion(versions,snap);
  assert.equal(addVersion(versions,{...snap,updatedAt:'later'}).a.length,1);
  for (let i=0;i<25;i++) versions=addVersion(versions,{...snap,input:String(i)});
  assert.equal(versions.a.length,20);
});
test('reply drafts retain the recipient and normalized subject', () => {
  assert.equal(addressOf('Alex <alex@example.com>'),'alex@example.com');
  assert.equal(baseSubject('Re: Fwd: Website'),'Website');
  const draft = replyDraft({from:'Alex <alex@example.com>',subject:'Re: Website',body:'Need a website.'});
  assert.equal(draft.to,'alex@example.com');
  assert.equal(draft.subject,'Re: Website');
  assert.ok(draft.body.length);
});
test('AI brief rejects invented quotes', async () => {
  const model = {prompt:async () => JSON.stringify({overview:'website',budget:'$999'})};
  const brief = await groundedBrief(model,'We need a website.');
  assert.equal(brief.overview,'website');
  assert.equal(brief.budget,'To be confirmed');
});
