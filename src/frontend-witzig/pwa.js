// Installierbare App: Service Worker, Install-Knopf und Update-Hinweis.
// Läuft auf allen Seiten; den Install-Knopf gibt es nur auf der Startseite.
(() => {
  const SCHON_INSTALLIERT = "vamos-installiert";
  const merke = (schluessel, wert) => { try { localStorage.setItem(schluessel, wert); } catch {} };
  const lies = (schluessel) => { try { return localStorage.getItem(schluessel); } catch { return null; } };

  // ---------- Läuft die App schon installiert? ----------
  const laeuftAlsApp = () =>
    ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"]
      .some((modus) => matchMedia(`(display-mode: ${modus})`).matches) ||
    navigator.standalone === true; // iOS
  if (laeuftAlsApp()) merke(SCHON_INSTALLIERT, "1");

  // ---------- Welches System, welcher Browser? ----------
  const ua = navigator.userAgent;
  const istIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const istAndroid = /Android/.test(ua);
  const istFirefox = /Firefox|FxiOS/.test(ua);
  const istChromium = /Chrome|Chromium|CriOS|Edg|OPR|SamsungBrowser/.test(ua);
  const istMacSafari = /Macintosh/.test(ua) && /Safari/.test(ua) && !istChromium && !istFirefox && !istIOS;

  // Anleitung für Browser ohne eigenen Installationsdialog.
  // null = kein Weg zur Installation (z. B. Firefox am Desktop) → kein Knopf.
  const anleitung = (() => {
    if (istIOS) return {
      titel: "Auf dem iPhone/iPad installieren",
      schritte: [
        "Tippe auf <strong>Teilen</strong> <span aria-hidden=\"true\">(□↑)</span> – in Safari unten, in Chrome oben in der Adressleiste.",
        "Wähle <strong>„Zum Home-Bildschirm“</strong> (evtl. erst nach unten scrollen).",
        "Tippe oben rechts auf <strong>„Hinzufügen“</strong>.",
      ],
    };
    if (istMacSafari) return {
      titel: "Auf dem Mac installieren",
      schritte: [
        "Öffne in der Menüleiste <strong>Ablage</strong>.",
        "Wähle <strong>„Zum Dock hinzufügen …“</strong>.",
        "Bestätige mit <strong>„Hinzufügen“</strong>.",
      ],
    };
    if (istAndroid && istFirefox) return {
      titel: "Mit Firefox installieren",
      schritte: [
        "Tippe auf das Menü <strong>⋮</strong>.",
        "Wähle <strong>„Installieren“</strong> bzw. <strong>„Zum Startbildschirm hinzufügen“</strong>.",
      ],
    };
    // Chrome, Edge, Samsung, Opera, Brave haben einen eigenen Dialog (beforeinstallprompt).
    // Firefox am Desktop kann Web-Apps nicht installieren.
    return null;
  })();

  // ---------- Install-Knopf (nur Startseite) ----------
  const knopf = document.getElementById("installieren");
  let installDialog = null; // beforeinstallprompt (Chrome, Edge, Samsung, Opera, Brave …)

  const zeigeKnopf = () => { if (knopf && !laeuftAlsApp()) knopf.hidden = false; };
  const versteckeKnopf = () => { if (knopf) knopf.hidden = true; };

  // Chromium meldet sich nur, wenn die App installierbar und NOCH NICHT installiert ist.
  addEventListener("beforeinstallprompt", (ereignis) => {
    ereignis.preventDefault(); // eigener Knopf statt der Mini-Leiste des Browsers
    installDialog = ereignis;
    zeigeKnopf();
  });
  addEventListener("appinstalled", () => {
    installDialog = null;
    merke(SCHON_INSTALLIERT, "1");
    versteckeKnopf();
  });

  // Safari/iOS/Firefox-Android können nicht melden, ob die App installiert ist
  // (die installierte App hat dort eigenen Speicher). Darum zeigen wir die
  // Anleitung, bis man einmal „Schon installiert“ antippt.
  if (anleitung && !lies(SCHON_INSTALLIERT)) zeigeKnopf();

  const zeigeAnleitung = () => {
    const dialog = document.createElement("dialog");
    dialog.className = "pwa-dialog";
    dialog.innerHTML = `
      <h2>📲 ${anleitung.titel}</h2>
      <ol>${anleitung.schritte.map((s) => `<li>${s}</li>`).join("")}</ol>
      <div class="pwa-knoepfe">
        <button type="button" class="los klein" value="ok">Alles klar</button>
        <button type="button" class="los klein zweit" value="schon">Schon installiert</button>
      </div>`;
    dialog.addEventListener("click", (ereignis) => {
      const wert = ereignis.target.closest("button")?.value;
      if (wert === "schon") { merke(SCHON_INSTALLIERT, "1"); versteckeKnopf(); }
      if (wert || ereignis.target === dialog) dialog.close(); // auch Tipp neben den Dialog
    });
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  };

  knopf?.addEventListener("click", async () => {
    if (installDialog) {
      installDialog.prompt();
      const { outcome } = await installDialog.userChoice;
      installDialog = null; // jeder Dialog ist nur einmal verwendbar
      if (outcome === "accepted") versteckeKnopf();
      return;
    }
    if (anleitung) zeigeAnleitung();
  });

  // ---------- Service Worker und Updates ----------
  if (!("serviceWorker" in navigator)) return;

  let updateAngefordert = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (updateAngefordert) location.reload(); // nicht beim allerersten Start neu laden
  });

  // Immer den gerade wartenden Worker ansprechen: Kommt während der Hinweis offen ist
  // noch eine neuere Version, wird die frühere verworfen.
  const zeigeUpdateHinweis = (anmeldung) => {
    if (document.querySelector(".pwa-update")) return;
    const hinweis = document.createElement("div");
    hinweis.className = "pwa-update";
    hinweis.setAttribute("role", "status");
    hinweis.innerHTML = `
      <span>✨ <strong>Neue Version da!</strong></span>
      <button type="button" class="los klein">Jetzt laden</button>
      <button type="button" class="pwa-spaeter" aria-label="Später">✕</button>`;
    const [laden, spaeter] = hinweis.querySelectorAll("button");
    laden.addEventListener("click", () => {
      updateAngefordert = true;
      laden.disabled = true;
      laden.textContent = "Lädt …";
      anmeldung.waiting?.postMessage("update-laden");
    });
    spaeter.addEventListener("click", () => hinweis.remove());
    document.body.append(hinweis);
  };

  // Versionszeile im Fuß: „Version … · Nach Updates suchen“
  const fuss = document.querySelector(".fuss");
  const versionZeile = document.createElement("small");
  versionZeile.className = "pwa-version";
  const pruefKnopf = document.createElement("button");
  pruefKnopf.type = "button";
  pruefKnopf.textContent = "Nach Updates suchen";
  const versionText = document.createElement("span");
  versionZeile.append(versionText, " · ", pruefKnopf);

  const frageVersion = (worker) => new Promise((fertig) => {
    if (!worker) return fertig(null);
    const kanal = new MessageChannel();
    kanal.port1.onmessage = (e) => fertig(e.data);
    worker.postMessage("version", [kanal.port2]);
    setTimeout(() => fertig(null), 2000);
  });

  navigator.serviceWorker.register("sw.js").then(async (anmeldung) => {
    const beobachte = (worker) => {
      worker?.addEventListener("statechange", () => {
        // „installed“ + es gibt schon eine laufende Version = Update wartet
        if (worker.state === "installed" && navigator.serviceWorker.controller) zeigeUpdateHinweis(anmeldung);
      });
    };
    if (anmeldung.waiting && navigator.serviceWorker.controller) zeigeUpdateHinweis(anmeldung);
    beobachte(anmeldung.installing);
    anmeldung.addEventListener("updatefound", () => beobachte(anmeldung.installing));

    const pruefe = () => anmeldung.update().catch(() => {}); // offline: egal
    addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pruefe(); });
    setInterval(pruefe, 30 * 60 * 1000);

    if (!fuss) return;
    // Beim allerersten Besuch ist der Service Worker erst nach „ready“ aktiv
    const version = await frageVersion((await navigator.serviceWorker.ready).active);
    versionText.textContent = !version ? "Version unbekannt"
      : version.startsWith("__") ? "Entwicklungsversion" : `Version ${version}`;
    fuss.append(document.createElement("br"), versionZeile);

    pruefKnopf.addEventListener("click", async () => {
      pruefKnopf.disabled = true;
      pruefKnopf.textContent = "Suche …";
      try {
        await anmeldung.update();
        // Kurz warten, bis eine gefundene Version fertig installiert ist
        await new Promise((r) => setTimeout(r, 1500));
        pruefKnopf.textContent = anmeldung.waiting || anmeldung.installing
          ? "Neue Version gefunden!" : "Du hast die neueste Version ✓";
      } catch {
        pruefKnopf.textContent = "Keine Verbindung – später nochmal";
      }
      setTimeout(() => { pruefKnopf.disabled = false; pruefKnopf.textContent = "Nach Updates suchen"; }, 4000);
    });
  }).catch((fehler) => console.warn("Service Worker:", fehler));
})();
