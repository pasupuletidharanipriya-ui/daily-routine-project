const API = "/api";
let routines = [];
let profile = null;
let displayedMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedDate = dateToISO(new Date());

const byId = (id) => document.getElementById(id);

function dateToISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function showNotice(message, isError) {
  const notice = byId("notice");
  notice.textContent = message;
  notice.classList.toggle("error", Boolean(isError));
  notice.hidden = false;
  window.clearTimeout(showNotice.timeout);
  showNotice.timeout = window.setTimeout(() => { notice.hidden = true; }, 5000);
}

function calcAge(dob) {
  if (!dob) return null;
  const birthDate = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const beforeBirthday = today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
}

function calcBMI(weight, height) {
  const kg = Number(weight);
  const meters = Number(height) / 100;
  if (!Number.isFinite(kg) || !Number.isFinite(meters) || kg <= 0 || meters <= 0) return null;
  const bmi = kg / (meters * meters);
  let status = "Normal";
  if (bmi < 18.5) status = "Underweight";
  else if (bmi >= 30) status = "Obese";
  else if (bmi >= 25) status = "Overweight";
  return { value: bmi, status };
}

function calcHours(fromTime, toTime) {
  if (!fromTime || !toTime) return null;
  const from = fromTime.split(":").map(Number);
  const to = toTime.split(":").map(Number);
  if (from.length !== 2 || to.length !== 2 || [...from, ...to].some((n) => !Number.isFinite(n))) return null;
  let minutes = (to[0] * 60 + to[1]) - (from[0] * 60 + from[1]);
  if (minutes <= 0) minutes += 24 * 60;
  return minutes / 60;
}

function updateWellnessResults() {
  const age = calcAge(byId("dob").value);
  const bmi = calcBMI(byId("weight").value, byId("height").value);
  const hasInput = Boolean(byId("dob").value || byId("weight").value || byId("height").value);
  byId("wellness-results").hidden = !hasInput;
  byId("age-result").textContent = age === null ? "—" : String(age);
  byId("bmi-result").textContent = bmi ? bmi.value.toFixed(1) : "—";
  byId("bmi-status").textContent = bmi ? bmi.status : "—";
}

function updateHoursPreview() {
  const hours = calcHours(byId("from-time").value, byId("to-time").value);
  byId("hours-preview").textContent = hours === null ? "—" : `${hours.toFixed(2)} hrs`;
}

function checkWeekly() {
  if (!profile || !profile.lastWeeklyUpdate) {
    byId("weekly-card").hidden = true;
    return;
  }
  const lastUpdate = new Date(profile.lastWeeklyUpdate);
  const elapsedDays = (Date.now() - lastUpdate.getTime()) / (24 * 60 * 60 * 1000);
  const isDue = Number.isFinite(elapsedDays) && elapsedDays >= 7;
  byId("weekly-card").hidden = !isDue;
  if (isDue) {
    byId("weekly-weight").value = profile.weight;
    byId("weekly-height").value = profile.height;
  }
}

async function requestJSON(url, options) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
  return result;
}

async function loadData() {
  try {
    const result = await requestJSON(`${API}/routines`);
    routines = result.routines;
    profile = result.profile;
    if (profile) {
      byId("name").value = profile.name;
      byId("dob").value = profile.dob;
      byId("weight").value = profile.weight;
      byId("height").value = profile.height;
    }
    updateWellnessResults();
    checkWeekly();
    renderCalendar();
    renderDayDetails(selectedDate);
    byId("routine-count").textContent = String(routines.length);
  } catch (error) {
    showNotice(error.message, true);
  }
}

function renderCalendar() {
  const year = displayedMonth.getFullYear();
  const month = displayedMonth.getMonth();
  byId("month-label").textContent = displayedMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = byId("calendar-grid");
  grid.replaceChildren();

  for (let blank = 0; blank < mondayOffset; blank += 1) {
    const empty = document.createElement("span");
    empty.className = "calendar-day empty";
    empty.setAttribute("aria-hidden", "true");
    grid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const isoDate = dateToISO(new Date(year, month, day));
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.textContent = String(day);
    button.setAttribute("role", "gridcell");
    button.setAttribute("aria-label", new Date(year, month, day).toLocaleDateString(undefined, {
      weekday: "long", month: "long", day: "numeric", year: "numeric"
    }));
    button.setAttribute("aria-pressed", String(isoDate === selectedDate));
    if (routines.some((routine) => routine.date === isoDate)) button.classList.add("has-routine");
    if (isoDate === selectedDate) button.classList.add("selected");
    if (isoDate === dateToISO(new Date())) button.classList.add("today");
    button.addEventListener("click", () => {
      selectedDate = isoDate;
      renderCalendar();
      renderDayDetails(isoDate);
    });
    grid.appendChild(button);
  }
}

function renderDayDetails(date) {
  const parsedDate = new Date(`${date}T00:00:00`);
  byId("selected-date-label").textContent = Number.isNaN(parsedDate.getTime())
    ? "Select a day"
    : parsedDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const items = routines.filter((routine) => routine.date === date)
    .sort((a, b) => a.fromTime.localeCompare(b.fromTime));
  byId("day-count").textContent = items.length ? `${items.length} ${items.length === 1 ? "routine" : "routines"}` : "";
  const container = byId("day-routines");
  container.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No routines saved for this day yet.";
    container.appendChild(empty);
    return;
  }
  for (const item of items) {
    const row = document.createElement("div");
    row.className = "routine-item";
    const time = document.createElement("span");
    time.className = "routine-time";
    time.textContent = `${item.fromTime} – ${item.toTime}`;
    const name = document.createElement("span");
    name.className = "routine-item-name";
    name.textContent = item.activity;
    const duration = document.createElement("span");
    duration.className = "routine-hours";
    duration.textContent = `${Number(item.hours).toFixed(2)} hrs`;
    row.append(time, name, duration);
    container.appendChild(row);
  }
}

byId("registration-form").addEventListener("input", updateWellnessResults);
byId("from-time").addEventListener("input", updateHoursPreview);
byId("to-time").addEventListener("input", updateHoursPreview);
byId("prev-month").addEventListener("click", () => {
  displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() - 1, 1);
  renderCalendar();
});
byId("next-month").addEventListener("click", () => {
  displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 1);
  renderCalendar();
});

byId("registration-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    name: byId("name").value.trim(),
    dob: byId("dob").value,
    weight: Number(byId("weight").value),
    height: Number(byId("height").value)
  };
  try {
    const result = await requestJSON(`${API}/register`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    profile = result.profile;
    updateWellnessResults();
    checkWeekly();
    showNotice("Your profile has been saved.");
  } catch (error) {
    showNotice(error.message, true);
  }
});

byId("routine-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    date: byId("routine-date").value,
    fromTime: byId("from-time").value,
    toTime: byId("to-time").value,
    activity: byId("activity").value.trim()
  };
  try {
    const result = await requestJSON(`${API}/routine`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    routines.push(result.routine);
    byId("routine-count").textContent = String(routines.length);
    selectedDate = payload.date;
    const date = new Date(`${payload.date}T00:00:00`);
    displayedMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    renderCalendar();
    renderDayDetails(selectedDate);
    byId("activity").value = "";
    updateHoursPreview();
    showNotice("Routine added to your day.");
  } catch (error) {
    showNotice(error.message, true);
  }
});

byId("weekly-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const result = await requestJSON(`${API}/weekly-update`, {
      method: "POST",
      body: JSON.stringify({
        weight: Number(byId("weekly-weight").value),
        height: Number(byId("weekly-height").value)
      })
    });
    profile = result.profile;
    byId("weight").value = profile.weight;
    byId("height").value = profile.height;
    updateWellnessResults();
    checkWeekly();
    showNotice("Weekly wellness update saved.");
  } catch (error) {
    showNotice(error.message, true);
  }
});

const today = new Date();
byId("today-label").textContent = today.toLocaleDateString(undefined, {
  weekday: "short", month: "short", day: "numeric"
});
byId("dob").max = dateToISO(today);
byId("routine-date").value = selectedDate;
loadData();
