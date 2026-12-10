const express = require('express');
const bodyParser = require('body-parser');
const supabaseClient = require('@supabase/supabase-js');
const { isValidStateAbbreviation } = require('usa-state-validator');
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
  res.sendFile('public/Customers.html', { root: __dirname });
});

app.get('/customers', async (req, res) => {
  console.log('Attempting to get all Customers');

  const { data, error } = await supabase.from('customer').select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: 'An error occurred when attempting to retrieve your data',
    });
  } else {
    console.log(`Recieved Data: ${JSON.stringify(data)}`);
    res.json(data);
  }
});

app.post('/customer', async (req, res) => {
  console.log('Attempting to add Customer');
  console.log(`Request: ${JSON.stringify(req.body)}`);

  const firstName = req.body.firstName;
  const lastName = req.body.lastName;
  const state = req.body.state;

  if (!isValidStateAbbreviation(state)) {
    console.log(`State: ${state} is Invalid`);
    res.statusCode = 400;
    res.json({
      message: `${state} is not a valid 2 Letter Abbreviation for a state`,
    });
    return;
  }

  const { data, error } = await supabase
    .from('customer')
    .insert([
      {
        customer_first_name: firstName,
        customer_last_name: lastName,
        customer_state: state,
      },
    ])
    .select();

  if (error) {
    console.log(`Error: ${JSON.stringify(error)}`);
    res.statusCode = 500;
    res.json({
      message: 'An error occurred when attempting to save your data',
    });
  } else {
    console.log(`Saved Data: ${JSON.stringify(data)}`);
    res.json(data);
  }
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

app.listen(port, () => {
  console.log(`App is available on port: ${port}`);
});
