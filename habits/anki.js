(() => {
  const el = (id) => document.getElementById(id);

  el("tab-anki").addEventListener("click", () => {
    el("tab-anki").classList.add("active");
    ["tab-garden", "tab-audit"].forEach((id) => el(id).classList.remove("active"));
    el("section-garden").hidden = el("section-audit").hidden = true;
    el("section-anki").hidden = false;
  });
  ["tab-garden", "tab-audit"].forEach((id) => el(id).addEventListener("click", () => {
    el("tab-anki").classList.remove("active");
    el("section-anki").hidden = true;
  }));

  function graph(days, values, unit, color) {
    const top = Math.max(1, ...values);
    const bars = values.map((v, i) => {
      const h = (v / top) * 150;
      return `<rect x="${i * 29 + 4}" y="${170 - h}" width="21" height="${h}" fill="${color}"><title>${days[i]}: ${v} ${unit}</title></rect>` +
        (i % 5 === 4 ? `<text x="${i * 29 + 14}" y="188" text-anchor="middle" font-size="11" fill="#8a96a8">${days[i].slice(5)}</text>` : "");
    }).join("");
    return `<svg viewBox="0 0 880 195" width="100%"><text x="4" y="12" font-size="11" fill="#8a96a8">max ${top} ${unit}</text><path d="M0 170H880" stroke="#293241"/>${bars}</svg>`;
  }

  fetch("data.json", { cache: "no-store" })
    .then((r) => r.json())
    .then((d) => {
      if (!d.anki) {
        el("anki-minutes").textContent = "No Anki data yet. Save and publish from the app.";
        return;
      }
      const end = new Date(`${d.updated}T12:00:00Z`);
      const days = Array.from({ length: 30 }, (_, i) =>
        new Date(end - (29 - i) * 86400000).toISOString().slice(0, 10));
      el("anki-minutes").innerHTML = graph(days, days.map((k) => d.anki[k]?.[0] ?? 0), "min", "#4d8fe0");
      el("anki-cards").innerHTML = graph(days, days.map((k) => d.anki[k]?.[1] ?? 0), "reviews", "#55b874");
    });
})();
