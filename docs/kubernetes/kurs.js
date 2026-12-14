// Gemeinsame Helfer für alle Kubernetes-Erklärseiten:
// Kopier-Knöpfe an Codeblöcken und kleine Quizfragen.
// Als normales <script> (nicht als Modul) eingebunden, damit die Seiten
// auch per Doppelklick (file://) funktionieren.

// Kopier-Knopf an jedes <pre class="cp">
document.querySelectorAll("pre.cp").forEach((pre) => {
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "copy";
  knopf.textContent = "Kopieren";
  knopf.addEventListener("click", async () => {
    // Text ohne den Knopf selbst
    const text = [...pre.childNodes].filter((n) => n !== knopf).map((n) => n.textContent).join("");
    try {
      await navigator.clipboard.writeText(text.trim() + "\n");
      knopf.textContent = "Kopiert ✓";
    } catch {
      knopf.textContent = "Bitte markieren";
    }
    setTimeout(() => (knopf.textContent = "Kopieren"), 1600);
  });
  pre.appendChild(knopf);
});

// Quiz: <div class="quiz" data-right="1"> mit .q, Knöpfen in .opts und .fb.
// data-tipp an einem Knopf: Erklärung, die bei diesem Knopf erscheint.
document.querySelectorAll(".quiz").forEach((quiz) => {
  const richtig = Number(quiz.dataset.right);
  const knoepfe = [...quiz.querySelectorAll(".opts button")];
  const fb = quiz.querySelector(".fb");
  fb.setAttribute("aria-live", "polite");
  knoepfe.forEach((k, i) => {
    k.type = "button";
    k.addEventListener("click", () => {
      knoepfe.forEach((x) => x.classList.remove("right", "wrong"));
      const ok = i === richtig;
      k.classList.add(ok ? "right" : "wrong");
      fb.textContent = (ok ? "Richtig! " : "Nicht ganz. ") + (k.dataset.tipp ?? "");
    });
  });
});
