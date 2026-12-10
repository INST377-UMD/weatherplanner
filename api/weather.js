export default async function handler(req, res) {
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

    res.status(200).json({
      name: place.name,
      region: place.admin1 || place.country,
      latitude: place.latitude,
      longitude: place.longitude,
      daily: weather.daily,
    });
  } catch (err) {
    res.status(500).json({ error: 'could not reach the weather service' });
  }
}