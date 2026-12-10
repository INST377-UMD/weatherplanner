const form = document.getElementById('planForm');
const results = document.getElementById('results');
const startDate = document.getElementById('startDate');
const endDate = document.getElementById('endDate');
let map, markers;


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
  markers.clearLayers();

  Promise.allSettled(names.map(getWeather)).then((outcomes) => {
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

function loadPlans() {
  fetch('/api/plans')
    .then((res) => res.json())
    .then((plans) => {
      if (!Array.isArray(plans)) {
        console.error('could not load plans', plans);
        return;
      }
      const list = document.getElementById('planList');
      list.replaceChildren();
      if (!plans.length) {
        list.textContent = 'no saved plans';
        return;
      }
      plans.forEach((plan) => {
        const item = document.createElement('li');

        const open = document.createElement('button');
        open.type = 'button';
        open.textContent = '${plan.plan_name} (${plan.start_date} to ${plan.end_date})';
        open.addEventListener('click', () => openPlan(plan));

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'delete';
        remove.addEventListener('click', () => deletePlan(plan));
      });
    });
  }

function openPlan(plan) {
  document.getElementById('planName').value = plan.plan_name;
  startDate.value = plan.start_date;
  endDate.value = plan.end_date;
  setLocations(plan.locations);
  showPlan(plan.locations);
  document.getElementById('planDetails').hidden = false;
}

function deletePlan(plan) {
  if (!confirm(`Delete plan "${plan.plan_name}"?`)) return;

  fetch(`api/plans/${plan.id}`, {method: 'DELETE'})
  .then((res) => {
    if(!res.ok) throw new Error('could not delete plan');

    if (document.getElementById('planTitle').textContent === plan.plan_name) {
        document.getElementById('planDetails').hidden = true;
    }
    loadPlans();
  })
  .catch((error) => {
    console.error('Error deleting plan:', error);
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
  }).then(loadPlans);
}

document.getElementById('showWeather').addEventListener('click', (event) => {
  event.preventDefault();
  if (!document.getElementById('planForm').reportValidity()) return;

  const names = [...document.querySelectorAll('.location')].map((i) => i.value.trim());
  savePlan(names);
  showPlan(names);
});