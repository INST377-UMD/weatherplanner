const form = document.getElementById('planForm');
const results = document.getElementById('results');
const startDate = document.getElementById('startDate');
const endDate = document.getElementById('endDate');
let map, markers;
let charts = [];


const toISO = (d) => d.toLocaleDateString('en-CA'); 
const last = new Date();
last.setDate(last.getDate() + 15);
for (const input of [startDate, endDate]) {
  input.min = toISO(new Date());
  input.max = toISO(last);
}
startDate.addEventListener('change', () => (endDate.min = startDate.value));

function addLocationRow(value = '') {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'location';
  input.placeholder = 'another city';
  input.required = true;
  input.value = value;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'remove';
  const row = document.createElement('div');
  row.append('location: ', input, ' ', remove);
  remove.addEventListener('click', () => row.remove());
  document.getElementById('locations').append(row);
}

document.getElementById('addLocation').addEventListener('click', () => addLocationRow());
function setLocations(names) {
  document.querySelectorAll('#locations div').forEach((row) => row.remove());
  document.querySelector('.location').value = names[0];
  names.slice(1).forEach((name) => addLocationRow(name));
}

function getWeather(location) {
  const params = new URLSearchParams({ location, start: startDate.value, end: endDate.value });
  return fetch(`/api/weather?${params}`).then((res) =>
    res.json().then((data) => {
      if (!res.ok) throw new Error(data.error);
      return data;
    })
  );
}

function addCard(title) {
  const card = document.createElement('div');
  card.className = 'forecast';
  const heading = document.createElement('h3');
  heading.textContent = title;
  card.append(heading);
  results.append(card);
  return card;
}

function showForecast({ name, region, latitude, longitude, daily }) {
  const card = addCard(`${name}, ${region}`);

  const chartBox = document.createElement('div');
  chartBox.className = 'chart-box';
  const canvas = document.createElement('canvas');
  chartBox.append(canvas);
  card.append(chartBox);

  charts.push(
    new Chart(canvas, {
      type: 'line',
      data: {
        labels: daily.time,
        datasets: [
          {
            label: 'High (°F)',
            data: daily.temperature_2m_max,
            borderColor: '#d9534f',
            backgroundColor: '#d9534f',
            tension: 0.3,
          },
          {
            label: 'Low (°F)',
            data: daily.temperature_2m_min,
            borderColor: '#2a7fba',
            backgroundColor: '#2a7fba',
            tension: 0.3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { title: { display: true, text: '°F' } } },
      },
    })
  );

  const table = document.createElement('table');
  table.innerHTML = '<tr><th>date</th><th>high</th><th>low</th><th>rain chance</th></tr>';
  daily.time.forEach((date, i) => {
    const row = table.insertRow();
    [date, `${daily.temperature_2m_max[i]}°F`, `${daily.temperature_2m_min[i]}°F`,
      `${daily.precipitation_probability_max[i]}%`]
      .forEach((value) => (row.insertCell().textContent = value));
  });
  card.append(table);
  L.marker([latitude, longitude]).addTo(markers).bindPopup(name);
}
function showPlan(names) {
  document.getElementById('planDetails').hidden = false;
  document.getElementById('planTitle').textContent = document.getElementById('planName').value;
  results.replaceChildren();

  if (!map) {
    map = L.map('map').setView([39, -98], 4);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    markers = L.featureGroup().addTo(map);
  }
  charts.forEach((chart) => chart.destroy());
  charts = [];
  markers.clearLayers();

  Promise.allSettled(names.map(getWeather)).then((outcomes) => {
    charts.forEach((chart) => chart.destroy());
    charts = [];
    results.replaceChildren();
    results.replaceChildren();
    outcomes.forEach((outcome, i) => {
      if (outcome.status === 'fulfilled') showForecast(outcome.value);
      else addCard(`${names[i]}: ${outcome.reason.message}`);
    });

    if (markers.getLayers().length) {
      map.fitBounds(markers.getBounds(), { maxZoom: 10, padding: [30, 30] });
    }
  });
}

let savedPlans = [];

function renderPlans() {
  const list = document.getElementById('planList');
  list.replaceChildren();

  if (!savedPlans.length) {
    list.textContent = 'No saved plans yet. Fill in the form to make one.';
    return;
  }

  savedPlans.forEach((plan) => {
    const card = document.createElement('div');
    card.className = 'plan-card';

    const title = document.createElement('h3');
    title.textContent = plan.plan_name;

    const dates = document.createElement('p');
    dates.textContent = `${plan.start_date} to ${plan.end_date}`;

    const places = document.createElement('p');
    places.textContent = plan.locations.join(', ');

    const open = document.createElement('button');
    open.type = 'button';
    open.textContent = 'view forecast';
    open.addEventListener('click', () => openPlan(plan));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'delete';
    remove.addEventListener('click', () => deletePlan(plan));

    card.append(title, dates, places, open, ' ', remove);
    list.append(card);
  });
}

function loadPlans() {
  document.getElementById('planList').textContent = 'No plans yet, you should add one!';
  fetch('/api/plans')
    .then((res) => res.json())
    .then((plans) => {
      if (!Array.isArray(plans)) {
        document.getElementById('planList').textContent =
          'Could not load your plans. Try refreshing the page.';
        console.error('could not load plans:', plans);
        return;
      }
      savedPlans = plans;
      renderPlans();
    });
}

function savePlan(names) {
  return fetch('/api/plans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      planName: document.getElementById('planName').value,
      locations: names,
      startDate: startDate.value,
      endDate: endDate.value,
    }),
  })
    .then((res) =>
      res.json().then((data) => {
        if (!res.ok) throw new Error(data.error);
        savedPlans.unshift(data); // newest first, matches the server's order
        renderPlans();
      })
    )
    .catch((err) => console.error(err));
}

function deletePlan(plan) {
  if (!confirm(`Delete "${plan.plan_name}"?`)) return;

  fetch(`/api/plans/${plan.id}`, { method: 'DELETE' })
    .then((res) => {
      if (!res.ok) throw new Error('delete failed');
      if (document.getElementById('planTitle').textContent === plan.plan_name) {
        document.getElementById('planDetails').hidden = true;
      }
      savedPlans = savedPlans.filter((p) => p.id !== plan.id);
      renderPlans();
    })
    .catch((err) => console.error(err));
}

function openPlan(plan) {
  document.getElementById('planName').value = plan.plan_name;
  startDate.value = plan.start_date;
  endDate.value = plan.end_date;
  setLocations(plan.locations);
  showPlan(plan.locations);
  document.getElementById('planDetails').hidden = false;
}

document.getElementById('showWeather').addEventListener('click', (event) => {
  event.preventDefault();
  if (!document.getElementById('planForm').reportValidity()) return;

  const names = [...document.querySelectorAll('.location')].map((i) => i.value.trim());
  savePlan(names);
  showPlan(names);
});

const tabs = document.querySelectorAll('.tab');
const panels = document.querySelectorAll('.panel');

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((t) => t.classList.remove('active'));
    panels.forEach((p) => p.classList.remove('active'));

    tab.classList.add('active');
    document.getElementById(tab.dataset.target).classList.add('active');
  });
});

loadPlans();