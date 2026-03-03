// Storage key
const STORAGE_KEY = "studentPlannerData";

const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

// Load or initialize data
function loadData() {
  let data = localStorage.getItem(STORAGE_KEY);
  if (data) return JSON.parse(data);
  return {
    wakeTime: "07:00",
    sleepTime: "22:00",
    schedule: {
      // day: [{title, start, end}]
    }
  };
}

// Save data to localStorage
function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// Convert HH:MM to minutes
function toMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

// Convert minutes to HH:MM
function toTime(m) {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h.toString().padStart(2,'0')}:${mm.toString().padStart(2,'0')}`;
}

// Add activity to schedule
function addActivity() {
  const title = document.getElementById("activityTitle").value.trim();
  const day = document.getElementById("activityDay").value;
  const start = document.getElementById("startTime").value;
  const end = document.getElementById("endTime").value;

  if (!title || !start || !end) {
    alert("Please fill all fields.");
    return;
  }

  if (toMinutes(end) <= toMinutes(start)) {
    alert("End time must be after start time.");
    return;
  }

  let data = loadData();
  if (!data.schedule[day]) data.schedule[day] = [];
  data.schedule[day].push({title, start, end});

  // Sort by start time
  data.schedule[day].sort((a,b) => toMinutes(a.start) - toMinutes(b.start));

  saveData(data);
  alert("Activity added!");

  // Clear inputs
  document.getElementById("activityTitle").value = "";
  document.getElementById("startTime").value = "";
  document.getElementById("endTime").value = "";

  if (day === document.getElementById("daySelector").value) loadDay();
}

// Save wake and sleep times
function saveWakeSleep() {
  const wake = document.getElementById("wakeTime").value;
  const sleep = document.getElementById("sleepTime").value;

  if (!wake || !sleep) {
    alert("Set wake and sleep times.");
    return;
  }
  if (toMinutes(sleep) <= toMinutes(wake)) {
    alert("Sleep time must be after wake time.");
    return;
  }

  let data = loadData();
  data.wakeTime = wake;
  data.sleepTime = sleep;
  saveData(data);
  alert("Wake & sleep times saved!");
  loadDay();
}

// Load and display schedule for selected day
function loadDay() {
  const day = document.getElementById("daySelector").value;
  document.getElementById("selectedDay").textContent = day;

  let data = loadData();
  document.getElementById("wakeTime").value = data.wakeTime;
  document.getElementById("sleepTime").value = data.sleepTime;

  const timeline = document.getElementById("timeline");
  timeline.innerHTML = "";

  const wakeM = toMinutes(data.wakeTime);
  const sleepM = toMinutes(data.sleepTime);
  const totalAwake = sleepM - wakeM;

  let activities = data.schedule[day] || [];

  // Draw timeline background hour marks
  for (let i = 0; i <= totalAwake; i += 30) {
    const timeLabel = toTime(wakeM + i);
    const mark = document.createElement("div");
    mark.style.position = "absolute";
    mark.style.top = (i * 600 / totalAwake) + "px";
    mark.style.left = "0";
    mark.style.width = "20px";
    mark.style.borderTop = "1px solid #ccc";
    mark.style.fontSize = "12px";
    mark.textContent = timeLabel;
    timeline.appendChild(mark);
  }

  // Draw activities as blocks
  activities.forEach(act => {
    const block = document.createElement("div");
    block.className = "block activity-block";
    const start = toMinutes(act.start);
    const end = toMinutes(act.end);
    block.style.top = ((start - wakeM) * 600 / totalAwake) + "px";
    block.style.height = ((end - start) * 600 / totalAwake) + "px";
    block.textContent = act.title + ` (${act.start} - ${act.end})`;
    timeline.appendChild(block);
  });

  // Calculate free time and show free slots
  let freeTime = 0;
  let freeSlots = [];
  let lastEnd = wakeM;

  activities.forEach(act => {
    const start = toMinutes(act.start);
    if (start > lastEnd) {
      freeSlots.push([lastEnd, start]);
      freeTime += start - lastEnd;
    }
    lastEnd = Math.max(lastEnd, toMinutes(act.end));
  });

  if (lastEnd < sleepM) {
    freeSlots.push([lastEnd, sleepM]);
    freeTime += sleepM - lastEnd;
  }

  document.getElementById("freeTimeText").textContent = `Total free time: ${(freeTime/60).toFixed(2)} hours`;

  // Save free slots for slot finder
  window.currentFreeSlots = freeSlots;
  window.currentDay = day;
}

// Find free slots fitting requested duration
function findFreeSlots() {
  const durationHours = parseFloat(document.getElementById("requestDuration").value);
  const day = document.getElementById("requestDay").value;

  if (!durationHours || durationHours <= 0) {
    alert("Enter a positive duration");
    return;
  }

  let data = loadData();
  const wakeM = toMinutes(data.wakeTime);
  const sleepM = toMinutes(data.sleepTime);
  const totalAwake = sleepM - wakeM;

  const activities = data.schedule[day] || [];

  // Calculate free slots again for selected day
  let freeSlots = [];
  let lastEnd = wakeM;

  activities.forEach(act => {
    const start = toMinutes(act.start);
    if (start > lastEnd) freeSlots.push([lastEnd, start]);
    lastEnd = Math.max(lastEnd, toMinutes(act.end));
  });

  if (lastEnd < sleepM) freeSlots.push([lastEnd, sleepM]);

  // Filter slots that fit duration
  const neededMins = durationHours * 60;
  const fittingSlots = freeSlots.filter(([start,end]) => (end - start) >= neededMins);

  const container = document.getElementById("freeSlots");
  container.innerHTML = "";

  if (fittingSlots.length === 0) {
    container.textContent = "No available slots found.";
    return;
  }

  // Show buttons for each slot
  fittingSlots.forEach(([start,end], i) => {
    const slotBtn = document.createElement("button");
    slotBtn.className = "freeSlotButton";
    slotBtn.textContent = `${toTime(start)} - ${toTime(start + neededMins)}`;
    slotBtn.onclick = () => {
      addRequestedSlot(day, start, start + neededMins);
      container.innerHTML = "Added!";
      loadDay();
    };
    container.appendChild(slotBtn);
  });
}

// Add requested slot as new activity
function addRequestedSlot(day, startMins, endMins) {
  let data = loadData();
  if (!data.schedule[day]) data.schedule[day] = [];
  data.schedule[day].push({
    title: "Requested Slot",
    start: toTime(startMins),
    end: toTime(endMins)
  });
  data.schedule[day].sort((a,b) => toMinutes(a.start) - toMinutes(b.start));
  saveData(data);
}

// Weekly overview
function weeklyOverview() {
  const container = document.getElementById("weeklySummary");
  let data = loadData();

  let html = `<table border="1" cellpadding="5" cellspacing="0" style="border-collapse: collapse; width: 100%; max-width: 500px;">
  <tr>
    <th>Day</th>
    <th>Scheduled Hours</th>
    <th>Free Hours</th>
  </tr>`;

  const wakeM = toMinutes(data.wakeTime);
  const sleepM = toMinutes(data.sleepTime);
  const totalAwake = sleepM - wakeM;

  days.forEach(day => {
    const activities = data.schedule[day] || [];
    let scheduledMins = 0;
    activities.forEach(act => {
      scheduledMins += toMinutes(act.end) - toMinutes(act.start);
    });
    const freeMins = totalAwake - scheduledMins;
    html += `<tr>
      <td>${day}</td>
      <td>${(scheduledMins/60).toFixed(2)}</td>
      <td>${(freeMins/60).toFixed(2)}</td>
    </tr>`;
  });

  html += "</table>";
  container.innerHTML = html;
}

// Initial loadPlanner for index.html (does nothing for now)
function loadPlanner() {
  // Just a placeholder, can extend if needed
}