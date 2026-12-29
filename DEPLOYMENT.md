# Deploy BriefReady

## Vercel or Netlify

Import the source project as a new site. Use the project root as the base directory.

| Setting | Value |
| --- | --- |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js | 20.19+ or 22.12+ |

The included `vercel.json` and `netlify.toml` provide build settings. No environment variables are required.

## Prebuilt static hosting

Upload the contents of `dist` to any static host. The separate static archive contains `index.html` and `assets/` at its root. Serve the site over HTTPS.

## Verify

1. Open the deployed URL in a private browser window.
2. Load a sample request and review its quoted findings.
3. Edit a brief, save it, and confirm it survives a refresh in the same browser.
4. Import a local .eml file and check the conversation preview and reply draft.
5. Check the Ask panel. On-device AI depends on browser support and may require a model download.

## Current scope

This is a browser-only application. Briefs and imported emails are stored in the current browser. There are no accounts or shared server storage. Gmail can open a prefilled draft, but live inbox synchronization is not implemented. AI suggestions require a supported browser model and must be reviewed before use.

## Local release check

~~~sh
npm ci
npm test
npm run build
npm run preview
~~~
