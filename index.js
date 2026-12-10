const express = require('express');
const bodyParser = require('body-parser');
const supabaseClient = require('@supabase/supabase-js');
const dotenv = require('dotenv');

const app = express();
const port = 3000;
dotenv.config();

app.use(bodyParser.json());
app.use(express.static(__dirname + '/public'));

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = supabaseClient.createClient(supabaseUrl, supabaseKey);

app.get('/', (req, res) => {
  res.sendFile('public/home.html', { root: __dirname });
});

app.get('/api/weather', async (req, res) => {
  const { location, start, end } = req.query;
  if (!location || !start || !end) {
    return res.status(400).json({ error: 'location, start and end are required' });
  }

  try {
    const geoParams = new URLSearchParams({ name: location, count: 1 });
    const geo = await (
      await fetch(`https://geocoding-api.open-meteo.com/v1/search?${geoParams}`)
    ).json();
    const place = geo.results?.[0];
    if (!place) return res.status(404).json({ error: 'location not found' });

    const params = new URLSearchParams({
      latitude: place.latitude,
      longitude: place.longitude,
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      temperature_unit: 'fahrenheit',
      timezone: 'auto',
      start_date: start,
      end_date: end,
    });
    const weather = await (
      await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
    ).json();
    if (weather.error) return res.status(400).json({ error: weather.reason });

    res.json({
      name: place.name,
      region: place.admin1 || place.country,
      latitude: place.latitude,
      longitude: place.longitude,
      daily: weather.daily,
    });
  } catch (err) {
    res.status(500).json({ error: 'could not reach the weather service' });
  }
});

app.post('/api/plans', async (req, res) => {
  const { planName, locations, startDate, endDate } = req.body;
  if (!planName || !Array.isArray(locations) || !locations.length || !startDate || !endDate) {
    return res.status(400).json({ error: 'planName, locations, startDate and endDate are required' });
  }

  const { data, error } = await supabase
    .from('plans')
    .insert([{ plan_name: planName, locations, start_date: startDate, end_date: endDate }])
    .select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({ error: 'could not save the plan' });
  }
  res.json(data[0]);
});

app.get('/api/plans', async (req, res) => {
  const { data, error } = await supabase
    .from('plans')
    .select()
    .order('created_at', { ascending: false });

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({ error: 'could not load plans' });
  }
  res.json(data);
});

app.delete('/api/plans/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('plans')
    .delete()
    .eq('id', req.params.id)
    .select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    return res.status(500).json({ error: 'could not delete the plan' });
  }
  if (!data.length) {
    return res.status(404).json({ error: 'plan not found' });
  }
  res.json({ deleted: data[0].id });
});

app.listen(port, () => {
  console.log(`App is available on port: ${port}`);
});
