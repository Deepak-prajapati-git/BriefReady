export const samples = [
  { name: 'Vague request', text: 'Need a modern, simple website ASAP for our bakery. Should look clean and work well on phones.' },
  { name: 'Partial email', text: 'Hi! We need a 5-page website for our studio with a contact form and an image gallery. We would like it ready in 3 weeks. Please keep it professional and easy to use. Thanks!' },
  { name: 'Detailed request', text: 'We need a 5-page website for our coffee shop: Home, About, Menu, Events and Contact. Include a contact form and an event calendar. Launch by March 15, 2027. Our budget is $4,500. The client will provide all copy and photos. We will host on Netlify. We will review progress every Friday. Acceptance criteria: all five pages load and the contact form sends an email.' }
];

export const fields = [
  ['overview', 'Project overview'], ['deliverables', 'Confirmed deliverables'],
  ['features', 'Confirmed features & functionality'], ['timeline', 'Target timeline & deadline'],
  ['budget', 'Budget / commercial terms'], ['content', 'Content & asset provider'],
  ['responsibilities', 'Responsibilities & communication'], ['technical', 'Technical constraints / hosting'],
  ['done', 'Definition of done']
];
const vague = [
  ['modern', 'Which visual styles or example sites should we follow?'],
  ['simple', 'What should be kept simple, and what must remain included?'],
  ['clean', 'Could you share examples of the visual style you prefer?'],
  ['ASAP', 'What is the exact deadline?'], ['quickly', 'What turnaround do you have in mind?'],
  ['soon', 'What date should we plan for?'], ['affordable', 'What budget range is available?'],
  ['budget-friendly', 'What budget range is available?'], ['easy', 'Which tasks should be easiest for users?'],
  ['professional', 'Could you share examples of the look you want?'], ['nice', 'Could you share visual references?'],
  ['user-friendly', 'Which user tasks should be prioritized?'], ['like Airbnb', 'Which aspects of the reference should we use?'],
  ['work well on phones', 'Which mobile layouts or behaviors are required?']
];
const rules = [
  ['Deliverable', /\b(?:\d+[- ](?:page|screen)s?\s+(?:website|site|app|application)|(?:website|web app|mobile app|landing page|online store|portfolio site|website redesign))(?:\s+for\s+(?:our|the|my|a|an)\s+[\w-]+(?:\s+(?:shop|studio|business|company))?)?\b/gi],
  ['Scope', /\b\d+[- ](?:pages?|screens?)\b/gi],
  ['Feature', /\b(?:contact form|image gallery|event calendar|booking system|payment integration|shopping cart|user accounts|search functionality|responsive design)\b/gi],
  ['Timeline', /\b(?:by\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+\d{1,2}(?:,?\s+\d{4})?|by\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|in\s+\d+\s+(?:days|weeks|months))\b/gi],
  ['Budget', /(?:[$£€₹]\s*[\d,]+(?:\.\d{2})?|\b(?:USD|INR|GBP|EUR)\s*[\d,]+)\b/gi],
  ['Content', /\b(?:the client|client|we|I|our team)\s+(?:will|shall)\s+(?:provide|supply|send|deliver)\s+[^.!?\n]+/gi],
  ['Technical', /\b(?:host(?:ed)?\s+(?:on|with)\s+[\w.-]+|hosting\s+(?:on|with)\s+[\w.-]+)\b/gi],
  ['Responsibilities', /\b(?:we will review progress|meet every|weekly (?:updates|meetings))[^.!?\n]*/gi],
  ['Acceptance', /\b(?:acceptance criteria|definition of done)\s*:\s*[^.!?\n]+/gi]
];
const dimensions = [
  ['Deliverable', 'Scope / deliverables', 'What pages or deliverables are in scope?', 'High'],
  ['Feature', 'Core features', 'Which features are must-haves?', 'High'],
  ['Timeline', 'Deadline', 'What is the exact deadline or target timeframe?', 'High'],
  ['Acceptance', 'Definition of done', 'How will we agree that the work is complete?', 'High'],
  ['Content', 'Content & asset ownership', 'Who will provide the copy, images and other assets?', 'Medium'],
  ['Budget', 'Budget', 'What budget range should we plan around?', 'Medium'],
  ['Technical', 'Hosting / technical constraints', 'Do you have a preferred host or technical constraints?', 'Medium']
];
export function isVerified(original, quote) {
  return typeof quote === 'string' && !!quote.trim() && original.includes(quote);
}
export function analyze(originalText) {
  const items = [];
  const add = (category, status, quote, note, question) => {
    if (status !== 'Missing' && !isVerified(originalText, quote)) return;
    if (items.some(i => i.category === category && i.quote === quote && i.status === status)) return;
    items.push({ id: String(items.length + 1), category, status, quote, summary: quote || category, note, question });
  };
  function affirmative(match) {
    const before = originalText.slice(0, match.index).split(/[.!?;\n]/).at(-1);
    return !/\b(?:no|without|exclude|excluding|omit|avoid|maybe|perhaps|not|don['’]t|doesn['’]t)\b/i.test(before);
  }
  for (const [category, pattern] of rules) {
    for (const match of originalText.matchAll(pattern)) {
      if (!affirmative(match)) continue;
      if (category === 'Content' && !/\b(?:copy|text|content|photos|images|assets|logo|brand|pictures|video|illustrations)\b/i.test(match[0])) continue;
      add(category, 'Confirmed', match[0], 'Explicitly mentioned in the request.');
    }
  }
  // Named pages are accepted only from an explicit list following a page count.
  const pageLists = /\b\d+[- ]pages?\b[^.!?\n:]{0,90}:\s*([A-Z][\w -]*(?:,\s*[A-Z][\w -]*)+(?:\s+and\s+[A-Z][\w -]*)?)/g;
  for (const match of originalText.matchAll(pageLists)) {
    if (!affirmative(match)) continue;
    for (const name of match[1].split(/,\s*|\s+and\s+/).map(s => s.trim()).filter(Boolean)) {
      add('Deliverable', 'Confirmed', name, 'Named in the requested page list.');
    }
  }
  for (const [term, question] of vague) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const match of originalText.matchAll(new RegExp('\\b' + escaped + '\\b', 'gi'))) {
      add(term === 'ASAP' || ['quickly', 'soon'].includes(term) ? 'Timeline' : 'Style', 'Unclear', match[0], 'This wording needs a measurable definition.', question);
    }
  }
  for (const [category, label, question, priority] of dimensions) {
    if (!items.some(i => i.category === category && i.status === 'Confirmed')) add(label, 'Missing', null, 'Not stated in the request.', question);
  }
  const confirmed = category => items.filter(i => i.status === 'Confirmed' && i.category === category).map(i => i.quote).join('; ') || 'To be confirmed';
  const brief = {
    overview: confirmed('Deliverable'), deliverables: confirmed('Deliverable'),
    features: confirmed('Feature'), timeline: confirmed('Timeline'), budget: confirmed('Budget'),
    content: confirmed('Content'), responsibilities: confirmed('Responsibilities'),
    technical: confirmed('Technical'), done: confirmed('Acceptance')
  };
  const checklist = items.filter(i => i.status === 'Confirmed' && i.category === 'Deliverable').map(i => ({ id: 'd' + i.id, text: i.quote, checked: false, confirmed: true }));
  for (const i of items.filter(i => i.status === 'Missing' && ['Scope / deliverables', 'Core features'].includes(i.category))) {
    checklist.push({ id: 'm' + i.id, text: i.category + ' [To be confirmed]', checked: false, confirmed: false });
  }
  const questions = [];
  for (const i of items.filter(i => i.status !== 'Confirmed')) {
    const priority = i.status === 'Missing' ? dimensions.find(d => d[1] === i.category)?.[3] || 'Medium' : i.category === 'Timeline' ? 'High' : 'Low';
    if (i.question && !questions.some(q => q.question === i.question)) questions.push({ priority, question: i.question });
  }
  questions.sort((a,b) => ['High','Medium','Low'].indexOf(a.priority) - ['High','Medium','Low'].indexOf(b.priority));
  return { originalText, items, brief, checklist, questions };
}
