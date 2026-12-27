"""Habit check-in. Keep this file in your website's habits folder."""
import json, subprocess, tkinter as tk
from datetime import date, timedelta
from pathlib import Path
from tkinter import messagebox

FOLDER = Path(__file__).resolve().parent
DATA = FOLDER / "data.json"
HABITS = ["Brushed teeth (AM)", "Brushed teeth (PM)", "Did PT", "Exercised", "Ate a vegetable"]
PRIZES = {"Coffee out": 100, "Used paperback": 250, "Dinner out": 600, "New workout shoes": 1500}
POINTS, ALL_BONUS = 5, 10

def git(*args):
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    r = subprocess.run(["git", *args], cwd=FOLDER, capture_output=True, text=True, creationflags=flags)
    if r.returncode:
        raise RuntimeError(r.stderr or r.stdout)

def load():
    data = json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else {}
    if "log" not in data:  # first run: replaces the sample data
        data = {"log": {}, "bought": []}
    return data

def summarize(data):
    log = data["log"]
    days = {d: len(h) * POINTS + (ALL_BONUS if len(h) == len(HABITS) else 0) for d, h in log.items()}
    # Streak counts days you showed up. One missed day is allowed, two in a row ends it.
    streak, misses, day = 0, 0, date.today()
    if not log.get(day.isoformat()):
        day -= timedelta(1)  # today isn't over yet
    while misses < 2 and log and day.isoformat() >= min(log):
        if log.get(day.isoformat()):
            streak, misses = streak + 1, 0
        else:
            misses += 1
        day -= timedelta(1)
    spent = sum(p["cost"] for p in data["bought"])
    data.update(days=days, balance=sum(days.values()) - spent, streak=streak,
                prizes=PRIZES, updated=date.today().isoformat())

def publish(message):
    summarize(data)
    DATA.write_text(json.dumps(data, indent=2), encoding="utf-8")
    try:
        git("add", "data.json")
        git("commit", "--allow-empty", "-m", message, "--", "data.json")
        git("pull", "--rebase", "--autostash")
        git("push")
        messagebox.showinfo("Saved", f"Published! {data['balance']} points, streak {data['streak']}.")
    except Exception as e:
        messagebox.showerror("Saved on this PC, but not published", str(e))
    refresh()

def chosen_date():
    return (date.today() - timedelta(which.get())).isoformat()

def refresh():
    done = data["log"].get(chosen_date(), [])
    for name, var in checks.items():
        var.set(name in done)
    summarize(data)
    status.set(f"{data['balance']} points  |  streak: {data['streak']} days")

def save():
    data["log"][chosen_date()] = [n for n, v in checks.items() if v.get()]
    publish("Habit check-in")

def buy(name, cost):
    summarize(data)
    if data["balance"] < cost:
        messagebox.showinfo("Not yet", f"{cost - data['balance']} more points to go.")
    elif messagebox.askyesno("Buy prize", f"Spend {cost} points on {name}?"):
        data["bought"].append({"name": name, "cost": cost, "date": date.today().isoformat()})
        publish("Bought a prize")

root = tk.Tk()
root.title("Habit check-in")
try:
    git("pull", "--rebase", "--autostash")
except Exception as e:
    messagebox.showwarning("Couldn't sync", str(e))
data = load()
which, status = tk.IntVar(value=0), tk.StringVar()
checks = {name: tk.BooleanVar() for name in HABITS}

def add(widget):
    widget.pack(anchor="w", padx=20, pady=3)

add(tk.Label(root, textvariable=status, font=("Segoe UI", 12, "bold")))
for text, value in (("Today", 0), ("Yesterday", 1)):
    add(tk.Radiobutton(root, text=text, variable=which, value=value, command=refresh))
for name, var in checks.items():
    add(tk.Checkbutton(root, text=name, variable=var, font=("Segoe UI", 11)))
add(tk.Button(root, text="Save and publish", command=save))
add(tk.Label(root, text="Prize shop"))
for name, cost in PRIZES.items():
    add(tk.Button(root, text=f"{name} ({cost})", command=lambda n=name, c=cost: buy(n, c)))
refresh()
root.mainloop()
