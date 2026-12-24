/**
 * Habit scoring. Reads the daily log from a JSON file and turns it into
 * points, streaks, and prize-shop status.
 *
 * Expected log shape (extra fields are ignored):
 * {
 *   "days": [{ "date": "YYYY-MM-DD", "sleepHours": 7.5, "workout": true }],
 *   "prizes": [{ "id": "coffee", "name": "Coffee out", "cost": 40 }],
 *   "redeemed": ["coffee"]
 * }
 *
 * Points for each logged day:
 *   10 when sleepHours is 7 or more
 *   10 when workout is true
 *   5 bonus when both are true — that day counts as a streak day
 *
 * A streak is consecutive calendar dates. A missing date breaks it.
 * The current streak includes today when today is logged, otherwise yesterday.
 * A logged today that misses the goal ends the streak at 0.
 */

export const RULES = {
  sleepGoalHours: 7,
  sleepPoints: 10,
  workoutPoints: 10,
  streakBonus: 5,
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function scoreHabits(data, options = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Habit data needs to be a JSON object.");
  }

  const days = scoreDays(normalizeDays(data.days));
  const earned = days.reduce((sum, day) => sum + day.points, 0);
  const shop = priceShop(data.prizes, data.redeemed, earned);
  const today = resolveToday(options.today);
  const streaks = currentStreaks(days, today);

  const recentCount = options.recentCount ?? 14;
  const recent = days.slice(-recentCount).reverse();

  return {
    source: typeof data.source === "string" ? data.source : "",
    rules: RULES,
    earned,
    spent: shop.spent,
    balance: shop.balance,
    streaks,
    days,
    recent,
    prizes: shop.prizes,
    unknownRedeemed: shop.unknownRedeemed,
  };
}

export async function loadAndScore(url = new URL("./data.json", import.meta.url), options) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not read habit data (${response.status}).`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Habit data is not valid JSON.");
  }

  return scoreHabits(data, options);
}

function scoreDays(days) {
  return days.map((day) => {
    const sleepHit = day.sleepHours >= RULES.sleepGoalHours;
    const workoutHit = day.workout;
    const bothHit = sleepHit && workoutHit;
    const sleepPoints = sleepHit ? RULES.sleepPoints : 0;
    const workoutPoints = workoutHit ? RULES.workoutPoints : 0;
    const bonusPoints = bothHit ? RULES.streakBonus : 0;

    return {
      ...day,
      sleepHit,
      workoutHit,
      bothHit,
      sleepPoints,
      workoutPoints,
      bonusPoints,
      points: sleepPoints + workoutPoints + bonusPoints,
    };
  });
}

function currentStreaks(days, today) {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const todayLogged = byDate.has(today);
  const through = todayLogged ? today : shiftDate(today, -1);
  const loggedThrough = byDate.has(through);

  return {
    today,
    through: loggedThrough ? through : null,
    todayLogged,
    sleep: loggedThrough ? streakLength(byDate, through, "sleepHit") : 0,
    workout: loggedThrough ? streakLength(byDate, through, "workoutHit") : 0,
    both: loggedThrough ? streakLength(byDate, through, "bothHit") : 0,
  };
}

function streakLength(byDate, start, flag) {
  let count = 0;
  let cursor = start;
  while (byDate.has(cursor) && byDate.get(cursor)[flag]) {
    count += 1;
    cursor = shiftDate(cursor, -1);
  }
  return count;
}

function priceShop(prizes, redeemed, earned) {
  const catalog = normalizePrizes(prizes);
  const knownIds = new Set(catalog.map((prize) => prize.id));
  const redeemedIds = new Set();
  const unknownRedeemed = [];

  if (redeemed != null && !Array.isArray(redeemed)) {
    throw new Error("Redeemed prizes need to be an array of ids.");
  }

  for (const id of redeemed ?? []) {
    if (typeof id !== "string" || !knownIds.has(id)) {
      unknownRedeemed.push(String(id));
      continue;
    }
    redeemedIds.add(id);
  }

  const spent = catalog.reduce((sum, prize) => {
    return redeemedIds.has(prize.id) ? sum + prize.cost : sum;
  }, 0);
  const balance = earned - spent;

  return {
    spent,
    balance,
    unknownRedeemed,
    prizes: catalog.map((prize) => {
      const claimed = redeemedIds.has(prize.id);
      return {
        ...prize,
        claimed,
        affordable: !claimed && balance >= prize.cost,
        shortfall: claimed ? 0 : Math.max(0, prize.cost - balance),
      };
    }),
  };
}

function normalizeDays(days) {
  if (!Array.isArray(days)) {
    throw new Error("Habit data needs a days array.");
  }

  const byDate = new Map();
  for (const day of days) {
    if (!day || typeof day.date !== "string" || !DATE_PATTERN.test(day.date)) {
      throw new Error("Each day needs a YYYY-MM-DD date.");
    }

    const sleepHours = Number(day.sleepHours);
    byDate.set(day.date, {
      date: day.date,
      sleepHours: Number.isFinite(sleepHours) ? sleepHours : 0,
      workout: day.workout === true,
    });
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function normalizePrizes(prizes) {
  if (prizes == null) return [];
  if (!Array.isArray(prizes)) {
    throw new Error("Prizes need to be an array.");
  }

  return prizes.map((prize) => {
    if (!prize || typeof prize.id !== "string" || prize.id === "" || typeof prize.name !== "string") {
      throw new Error("Each prize needs an id and a name.");
    }
    const cost = Number(prize.cost);
    if (!Number.isInteger(cost) || cost < 0) {
      throw new Error(`Prize "${prize.id}" needs a whole-number cost.`);
    }
    return { id: prize.id, name: prize.name, cost };
  });
}

function resolveToday(today) {
  if (typeof today === "string" && DATE_PATTERN.test(today)) return today;
  return isoDate(today instanceof Date ? today : new Date());
}

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDate(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}
