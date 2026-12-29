# BriefReady

BriefReady turns a pasted client request into an editable project brief, deliverables checklist and clarification questions. Every confirmed or unclear extraction is backed by an exact substring of the original request.

## Run locally

Install Node.js 20.19+ or 22.12+, then run:

~~~sh
npm install
npm run dev
~~~

Open the local address printed by Vite. Use the sample buttons to try the three example requests.

~~~sh
npm test
npm run build
npm run preview
~~~


<<<<<<< HEAD
- React and Vite provide the single-page interface. Plain CSS provides a responsive workspace shell, keyboard focus indicators and compact review panels.
- `src/engine.js` contains deterministic extractors, a vague-term dictionary, completeness checks, and strict case-sensitive substring verification.
- The review panel links extracted quotes to highlighted source text. The other tabs support editing, checklist management, and copying outputs.
- Workspace state is saved in browser localStorage. There are no accounts, server storage, or external API calls.
- Saved briefs are local snapshots with search and reopening. Switching requests preserves the current request in the library.
- Questions can be edited or excluded. The Gmail handoff opens a prefilled composer after a review step. It does not read an inbox, connect an account, or send mail automatically.
- The request editor imports local .txt and .eml files up to 2 MB. Email import supports plain-text bodies and common transfer encodings. HTML-only and deeply nested multipart emails are unsupported.
- The local message inbox supports bulk .eml import, search, read status, preview and creating a brief from a message. It does not synchronize with Gmail.
- The message assistant supports questions about a selected email or request. Where the browser exposes the built-in LanguageModel API, users can opt in to on-device AI. The browser may need to download a model. Other browsers use clearly labeled local source search and rule-based gap review.
- The inbox groups imported messages by sender and normalized subject. It includes search, status filters, conversation previews, reply drafts and a message insight pane.
- The dashboard shows saved-brief and inbox counts. Client profiles group local messages and briefs. Saved briefs support project status and up to 20 distinct saved versions.
- The brief editor can request on-device AI suggestions. Suggested fields must be exact source quotes and require review before applying. Reply drafts can optionally be refined with the browser model.
- Assistant conversations are held in the current view and are not saved. AI answers can be inaccurate and should be checked against the source.
- Briefs can be copied or downloaded as Markdown.
- The optional LLM enhancement described in the brief is not included. The deterministic engine works offline after installation and needs no API key.

## Limitations and privacy

Extraction is a drafting aid. Rules recognize a limited vocabulary and can miss context, negation, or unusual wording. Review every output before sending it to a client. A quote proves that text appears in the request, and does not independently establish its meaning.

Client text and edits persist in the current browser's local storage. Clear this site's browser data to remove the saved workspace. Clipboard copying requires a secure context such as HTTPS or localhost and browser permission.

Opening the Gmail composer sends the entered recipient, subject and message in a URL to Google. Review the draft first. Long messages may exceed URL limits, in which case copy the message into Gmail manually.

## Testing

The Node test suite covers eight requests, including empty and short input, vague and detailed requests, a partial email, dates and budgets, negation and uncertainty. Additional assertions check exact quotes, missing defaults, named pages, priority values, Markdown export and Gmail draft encoding. Run the production build with Vite before deployment.

## Deployment

For GitHub Pages, push `main` to the `Deepak-prajapati-git/BriefReady` repository, then set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The included workflow builds and deploys the app to `https://deepak-prajapati-git.github.io/BriefReady/`. The Vite base path is `/BriefReady/`; change it in `vite.config.js` if the repository name or Pages URL changes.

For Vercel or Netlify, import this directory as a project, use `npm run build` as the build command and `dist` as the output directory. No environment variables are required. Verify the deployed page and sample workflows in a private browser window.

## AI and contribution disclosure

OpenAI Codex assisted with implementation, styling, tests, and documentation. No external LLM API was used in the application. No individual team member contributions were supplied for attribution.
=======
>>>>>>> 6387ee4189ba8255ba03bd8a95b7e0429dc8b6ff
