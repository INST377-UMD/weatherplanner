const form = document.getElementById('planner');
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

document.getElementById('addLocation').addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'location';
  input.placeholder = 'another city';
  input.required = true;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'remove';
  const row = document.createElement('div');
  row.append('location: ', input, ' ', remove);
  remove.addEventListener('click', () => row.remove());
  document.getElementById('locations').append(row);
});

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

document.getElementById('showWeather').addEventListener('click', (event) => {
  event.preventDefault();
  if (!document.getElementById('planForm').reportValidity()) return;

  const names = [...document.querySelectorAll('.location')].map((i) => i.value.trim());

  document.getElementById('plan').hidden = false;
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
});