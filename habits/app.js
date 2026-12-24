import { loadAndScore } from "./score.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const summary = document.querySelector("#summary");
const report = document.querySelector("#report");
const error = document.querySelector("#error");

loadAndScore()
  .then(render)
  .catch((reason) => {
    summary.hidden = true;
    report.hidden = true;
    error.hidden = false;
    error.textContent = reason instanceof Error ? reason.message : "Could not load the habit log.";
  });

function render(result) {
  summary.hidden = true;
  error.hidden = true;
  report.hidden = false;

  document.querySelector("#source").textContent = result.source === "sample"
    ? "Sample log in data.json. Swap that file for real days when you have them."
    : "";
  document.querySelector("#rules").textContent = ruleText(result.rules);
  document.querySelector("#points").textContent = `${result.balance} points left`;
  document.querySelector("#points-detail").textContent = pointsDetail(result);
  document.querySelector("#streak-note").textContent = streakNote(result.streaks);

  fillList(document.querySelector("#streaks"), [
    `Sleep: ${dayCount(result.streaks.sleep)}`,
    `Workout: ${dayCount(result.streaks.workout)}`,
    `Both: ${dayCount(result.streaks.both)}`,
  ]);

  fillDays(result.recent);
  fillShop(result);

  const warning = document.querySelector("#warning");
  if (result.unknownRedeemed.length > 0) {
    warning.hidden = false;
    warning.textContent = `Unrecognized redeemed prize ids: ${result.unknownRedeemed.join(", ")}.`;
  } else {
    warning.hidden = true;
  }
}

function fillDays(days) {
  const tbody = document.querySelector("#days tbody");
  tbody.replaceChildren();

  if (days.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = "No days in the log.";
    row.append(cell);
    tbody.append(row);
    return;
  }

  for (const day of days) {
    const row = document.createElement("tr");
    row.append(
      cell(formatDate(day.date)),
      cell(formatSleep(day.sleepHours), day.sleepHit),
      cell(day.workout ? "yes" : "no", day.workoutHit),
      pointsCell(day)
    );
    tbody.append(row);
  }
}

function fillShop(result) {
  const list = document.querySelector("#shop");
  if (result.prizes.length === 0) {
    fillList(list, ["No prizes in the log."]);
    return;
  }

  list.replaceChildren();
  for (const prize of result.prizes) {
    const item = document.createElement("li");
    item.append(`${prize.name} — ${prize.cost} points — `);
    const status = document.createElement("span");
    status.textContent = prizeStatus(prize);
    status.className = prize.claimed || !prize.affordable ? "miss" : "hit";
    item.append(status);
    list.append(item);
  }
}

function fillList(list, labels) {
  list.replaceChildren();
  for (const label of labels) {
    const item = document.createElement("li");
    item.textContent = label;
    list.append(item);
  }
}

function cell(text, hit) {
  const element = document.createElement("td");
  element.textContent = text;
  if (hit === true) element.className = "hit";
  if (hit === false) element.className = "miss";
  return element;
}

function pointsCell(day) {
  const element = cell(String(day.points), day.points > 0);
  element.title = pointsBreakdown(day);
  return element;
}

function pointsBreakdown(day) {
  const parts = [];
  if (day.sleepPoints) parts.push(`${day.sleepPoints} sleep`);
  if (day.workoutPoints) parts.push(`${day.workoutPoints} workout`);
  if (day.bonusPoints) parts.push(`${day.bonusPoints} bonus`);
  return parts.length ? parts.join(" + ") : "no points";
}

function ruleText(rules) {
  return `${rules.sleepPoints} points for ${rules.sleepGoalHours}+ hours of sleep, ${rules.workoutPoints} for a workout, and ${rules.streakBonus} bonus for a streak day (both).`;
}

function pointsDetail(result) {
  const spent = result.spent === 0 ? "nothing spent yet" : `${result.spent} spent`;
  return `${result.earned} earned · ${spent} · ${result.days.length} logged days`;
}

function streakNote(streaks) {
  if (!streaks.through) {
    return "Nothing logged for today or yesterday, so the current streaks are 0.";
  }
  const through = formatDate(streaks.through);
  if (streaks.todayLogged) {
    return `Current streaks run through ${through}. A missing date breaks a streak.`;
  }
  return `Today isn't in the log yet. Current streaks run through ${through}.`;
}

function prizeStatus(prize) {
  if (prize.claimed) return "redeemed";
  if (prize.affordable) return "affordable";
  return `${prize.shortfall} to go`;
}

function dayCount(count) {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

function formatSleep(hours) {
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded}h`;
}

function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return `${WEEKDAYS[date.getDay()]} ${MONTHS[month - 1]} ${day}`;
}
