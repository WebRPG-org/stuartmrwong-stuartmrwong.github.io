const $ = (id) => document.getElementById(id);

function fill(id, lines) {
  $(id).replaceChildren(...lines.map((text) => {
    const li = document.createElement("li");
    li.textContent = text;
    return li;
  }));
}

fetch("data.json", { cache: "no-store" })
  .then((r) => r.json())
  .then((d) => {
    if (!d.log) {
      $("summary").textContent = "No check-ins yet.";
      return;
    }
    $("summary").hidden = true;
    $("report").hidden = false;
    $("points").textContent = `${d.balance} points`;
    $("streak").textContent = `Streak: ${d.streak} days (as of ${d.updated})`;
    fill("days", Object.keys(d.log).sort().reverse().slice(0, 14).map((day) =>
      `${day}: ${d.days[day]} pts. ${d.log[day].join(", ") || "nothing logged"}`));
    fill("shop", Object.entries(d.prizes).map(([name, cost]) => {
      const times = d.bought.filter((p) => p.name === name).length;
      return `${name}: ${cost} points${times ? ` (bought ${times}x)` : ""}`;
    }));
  })
  .catch(() => { $("summary").textContent = "Could not load the habit log."; });
