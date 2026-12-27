const HABITS = ["Brushed teeth (AM)", "Brushed teeth (PM)", "Did PT", "Exercised",
  "Ate a vegetable", "Ate a fruit", "Ate a whole grain", "Ate a nut", "Ate a bean"];
const $ = (id) => document.getElementById(id);

function fill(id, items) {
  $(id).replaceChildren(...items.map(([text, done]) => {
    const li = document.createElement("li");
    li.textContent = text;
    li.className = done ? "done" : "";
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
    $("points").textContent = `${d.balance} PTS`;
    $("streak").textContent = `streak: ${d.streak} days`;
    const dates = Object.keys(d.log).sort();
    const latest = dates[dates.length - 1];
    $("latest").textContent = `Check-in ${latest}`;
    fill("habits", HABITS.map((h) => [h, d.log[latest].includes(h)]));
    const end = new Date(`${latest}T12:00:00Z`);
    fill("days", [6, 5, 4, 3, 2, 1, 0].map((back) => {
      const day = new Date(end - back * 86400000).toISOString().slice(0, 10);
      return [`${day.slice(5)}: ${(d.log[day] || []).length}`, false];
    }));
    fill("shop", Object.entries(d.prizes).map(([name, cost]) =>
      [`${name}: ${cost}`, d.balance >= cost]));
  })
  .catch(() => { $("summary").textContent = "Could not load the habit log."; });
