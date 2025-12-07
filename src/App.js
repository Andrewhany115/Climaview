import React, { useEffect, useState } from "react";
import "./App.css";

const API_BASE = "https://api.openweathermap.org/data/2.5";
const DEFAULT_CITY = "Los Angeles";

function App() {
  const [query, setQuery] = useState("");
  const [currentCity, setCurrentCity] = useState(DEFAULT_CITY);
  const [currentWeather, setCurrentWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const apiKey = process.env.REACT_APP_OPENWEATHER_API_KEY;

  useEffect(() => {
    const stored = localStorage.getItem("climaview_favorites");
    if (stored) {
      setFavorites(JSON.parse(stored));
    }
  }, []);

  useEffect(() => {
    fetchWeather(DEFAULT_CITY);
  }, []);

  useEffect(() => {
    localStorage.setItem("climaview_favorites", JSON.stringify(favorites));
  }, [favorites]);

  async function fetchWeather(city) {
    if (!apiKey) {
      setError("Missing API key. Set REACT_APP_OPENWEATHER_API_KEY in .env");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const currentUrl = `${API_BASE}/weather?q=${encodeURIComponent(
        city
      )}&appid=${apiKey}&units=imperial`;

      const forecastUrl = `${API_BASE}/forecast?q=${encodeURIComponent(
        city
      )}&appid=${apiKey}&units=metric`;

      const [currentRes, forecastRes] = await Promise.all([
        fetch(currentUrl),
        fetch(forecastUrl)
      ]);

      if (!currentRes.ok) {
        throw new Error("City not found.");
      }

      const currentData = await currentRes.json();
      const forecastData = await forecastRes.json();

      setCurrentCity(currentData.name);
      setCurrentWeather(formatCurrentWeather(currentData));
      setForecast(formatForecast(forecastData.list || []));
    } catch (err) {
      setError(err.message);
      setCurrentWeather(null);
      setForecast([]);
    } finally {
      setLoading(false);
    }
  }

  function formatCurrentWeather(data) {
    return {
      temp: Math.round(data.main.temp),
      feelsLike: Math.round(data.main.feels_like),
      humidity: data.main.humidity,
      wind: data.wind.speed,
      description: data.weather?.[0]?.description || "",
      icon: data.weather?.[0]?.icon || "01d"
    };
  }

  function formatForecast(list) {
    const byDay = {};

    list.forEach(entry => {
      const date = new Date(entry.dt * 1000);
      const dayKey = date.toISOString().split("T")[0];
      const hour = date.getHours();

      if (!byDay[dayKey]) byDay[dayKey] = [];
      byDay[dayKey].push({ hour, raw: entry });
    });

    return Object.keys(byDay)
      .sort()
      .slice(0, 5)
      .map(dayKey => {
        const entries = byDay[dayKey];
        const midday = entries.find(e => e.hour === 12);
        const chosen = midday || entries[0];

        const d = new Date(chosen.raw.dt * 1000);

        return {
          date: d,
          dayName: d.toLocaleDateString(undefined, { weekday: "short" }),
          temp: Math.round(chosen.raw.main.temp),
          description: chosen.raw.weather?.[0]?.description || "",
          icon: chosen.raw.weather?.[0]?.icon || "01d"
        };
      });
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (!query.trim()) return;
    fetchWeather(query.trim());
    setQuery("");
  }

  function handleFavoriteToggle(city) {
    if (favorites.includes(city)) {
      setFavorites(favorites.filter(c => c !== city));
    } else {
      setFavorites([...favorites, city]);
    }
  }

  return (
    <div className="App">
      <div className="app-shell">
        <header className="app-header">
          <div className="branding">
            <span className="logo-dot" />
            <span className="logo-text">ClimaView</span>
          </div>

          <form className="search-bar" onSubmit={handleSearchSubmit}>
            <input
              type="text"
              placeholder="Search city..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit">Search</button>
          </form>
        </header>

        <main className="app-main">
          <aside className="sidebar">
            <div className="sidebar-section">
              <h2>Current City</h2>
              <span className="current-city-name">{currentCity}</span>
              <button
                className={`fav-btn ${
                  favorites.includes(currentCity) ? "fav-on" : ""
                }`}
                onClick={() => handleFavoriteToggle(currentCity)}
              >
                {favorites.includes(currentCity) ? "★ Favorite" : "☆ Add Favorite"}
              </button>
            </div>

            <div className="sidebar-section">
              <h2>Favorites</h2>
              <div className="favorites-list">
                {favorites.map((c) => (
                  <button
                    key={c}
                    className="favorite-pill"
                    onClick={() => fetchWeather(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <section className="content">
            {loading && <div className="status status-loading">Loading...</div>}
            {!loading && error && (
              <div className="status status-error">{error}</div>
            )}

            {!loading && !error && currentWeather && (
              <>
                <WeatherCard city={currentCity} data={currentWeather} />
                <ForecastGrid forecast={forecast} />
              </>
            )}
          </section>
        </main>

        <footer className="app-footer">Data from OpenWeatherMap</footer>
      </div>
    </div>
  );
}

function WeatherCard({ city, data }) {
  const { temp, feelsLike, humidity, wind, description, icon } = data;
  const iconUrl = `https://openweathermap.org/img/wn/${icon}@2x.png`;

  return (
    <section className="card weather-card">
      <div className="weather-card-main">
        <div>
          <h1 className="city-name">{city}</h1>
          <p className="weather-description">
            {description.charAt(0).toUpperCase() + description.slice(1)}
          </p>
        </div>

        <div className="temp-block">
          <span className="temp-value">{temp} F</span>
          <img src={iconUrl} alt={description} className="weather-icon" />
        </div>
      </div>

      <div className="weather-card-details">
        <DetailChip label="Feels Like" value={`${feelsLike} F`} />
        <DetailChip label="Humidity" value={`${humidity}%`} />
        <DetailChip label="Wind" value={`${wind} mph`} />
      </div>
    </section>
  );
}

function DetailChip({ label, value }) {
  return (
    <div className="detail-chip">
      <span className="detail-label">{label}</span>
      <span className="detail-value">{value}</span>
    </div>
  );
}

function ForecastGrid({ forecast }) {
  return (
    <section className="card forecast-card">
      <h2>5-Day Forecast</h2>
      <div className="forecast-grid">
        {forecast.map((day) => {
          const iconUrl = `https://openweathermap.org/img/wn/${day.icon}.png`;

          return (
            <div key={day.date.toISOString()} className="forecast-item">
              <span className="forecast-day">{day.dayName}</span>
              <img src={iconUrl} alt={day.description} className="forecast-icon" />
              <span className="forecast-temp">{day.temp}F</span>
              <span className="forecast-desc">
                {day.description.charAt(0).toUpperCase() +
                  day.description.slice(1)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default App;
