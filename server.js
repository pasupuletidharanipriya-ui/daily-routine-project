const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, "data.json");

app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

function readData() {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return {
      profile: data.profile || null,
      routines: Array.isArray(data.routines) ? data.routines : [],
      weeklyUpdates: Array.isArray(data.weeklyUpdates) ? data.weeklyUpdates : []
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return { profile: null, routines: [], weeklyUpdates: [] };
    }
    throw error;
  }
}

function writeData(data) {
  const temporaryFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2));
  fs.renameSync(temporaryFile, DATA_FILE);
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isPositiveNumber(value) {
  return Number.isFinite(Number(value)) && Number(value) > 0;
}

app.post("/api/register", (req, res) => {
  const { name, dob, weight, height } = req.body || {};
  if (typeof name !== "string" || !name.trim() || !isValidDate(dob) ||
      !isPositiveNumber(weight) || !isPositiveNumber(height)) {
    return res.status(400).json({ error: "Enter a name, valid date of birth, weight, and height." });
  }

  try {
    const data = readData();
    const now = new Date().toISOString();
    data.profile = {
      name: name.trim(),
      dob,
      weight: Number(weight),
      height: Number(height),
      createdAt: data.profile ? data.profile.createdAt : now,
      lastWeeklyUpdate: data.profile ? data.profile.lastWeeklyUpdate : now
    };
    writeData(data);
    return res.json({ profile: data.profile });
  } catch (error) {
    console.error("Could not save registration:", error);
    return res.status(500).json({ error: "Could not save your profile." });
  }
});

app.post("/api/routine", (req, res) => {
  const { date, fromTime, toTime, activity } = req.body || {};
  if (!isValidDate(date) || typeof fromTime !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(fromTime) ||
      typeof toTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(toTime) ||
      typeof activity !== "string" || !activity.trim()) {
    return res.status(400).json({ error: "Enter a valid date, time range, and activity." });
  }

  const [fromHour, fromMinute] = fromTime.split(":").map(Number);
  const [toHour, toMinute] = toTime.split(":").map(Number);
  let minutes = (toHour * 60 + toMinute) - (fromHour * 60 + fromMinute);
  if (minutes <= 0) minutes += 24 * 60;

  try {
    const data = readData();
    const routine = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date,
      fromTime,
      toTime,
      activity: activity.trim(),
      hours: Number((minutes / 60).toFixed(2))
    };
    data.routines.push(routine);
    writeData(data);
    return res.status(201).json({ routine });
  } catch (error) {
    console.error("Could not save routine:", error);
    return res.status(500).json({ error: "Could not save this routine." });
  }
});

app.get("/api/routines", (req, res) => {
  try {
    const data = readData();
    return res.json({ routines: data.routines, profile: data.profile });
  } catch (error) {
    console.error("Could not read routines:", error);
    return res.status(500).json({ error: "Could not load your routines." });
  }
});

app.post("/api/weekly-update", (req, res) => {
  const { weight, height } = req.body || {};
  if (!isPositiveNumber(weight) || !isPositiveNumber(height)) {
    return res.status(400).json({ error: "Enter a valid weight and height." });
  }

  try {
    const data = readData();
    if (!data.profile) {
      return res.status(400).json({ error: "Register your profile before saving a weekly update." });
    }
    const updatedAt = new Date().toISOString();
    data.profile.weight = Number(weight);
    data.profile.height = Number(height);
    data.profile.lastWeeklyUpdate = updatedAt;
    data.weeklyUpdates.push({ weight: Number(weight), height: Number(height), updatedAt });
    writeData(data);
    return res.json({ profile: data.profile });
  } catch (error) {
    console.error("Could not save weekly update:", error);
    return res.status(500).json({ error: "Could not save your weekly update." });
  }
});

app.listen(PORT, () => {
  console.log(`Daily Routine Tracker is running at http://localhost:${PORT}`);
});
