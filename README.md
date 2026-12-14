# spanish-learning-app

App zum Spanisch-Lernen.

 
## GitHub Pages (statische Version)

Die verspielte Oberfläche läuft auch ohne Server auf GitHub Pages.
`pages/api-im-browser.js` beantwortet dort die `/api/…`-Aufrufe direkt im
Browser – mit denselben Modulen wie server2 (`woerter.js`, `woerter-extra.js`,
`lernlogik.js`). Der Lernfortschritt liegt in `localStorage`, gilt also nur
für den jeweiligen Browser.

- Lokal bauen: `npm run pages` → Ergebnis in `_site/`
- Veröffentlichen: Workflow `.github/workflows/pages.yml` bei jedem Push auf `main`
  (einmalig unter *Settings → Pages → Source* „GitHub Actions“ wählen)

Die App ist installierbar (PWA): Manifest, Icons für Android/Chrome/Edge
(auch „maskable“), Apple-Touch-Icon für iOS und ein Service Worker für den
Offline-Start.
