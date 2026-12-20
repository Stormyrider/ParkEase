import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./App.css";

const API = "http://127.0.0.1:5000/api";

const VEHICLE_RATES = [
  { id: "bike", label: "Bike", rate: "$2 / hr", zone: "Zone B" },
  { id: "car", label: "Car", rate: "$5 / hr", zone: "Zone C" },
  { id: "ev", label: "EV Bay", rate: "$4/hr + $2", zone: "Zone E" },
];

const FILTERS = [
  { id: "all", label: "All Bays" },
  { id: "bike", label: "Bikes" },
  { id: "car", label: "Cars" },
  { id: "ev", label: "EV Bays" },
];

function ParkEaseLogo() {
  return (
    <svg className="brand-logo" viewBox="0 0 52 52" fill="none" aria-hidden="true">
      <rect width="52" height="52" rx="14" fill="#1D4ED8" />
      <rect x="4" y="4" width="44" height="44" rx="10.5" stroke="#93C5FD" strokeOpacity="0.45" strokeWidth="1.5" />
      <path
        d="M16 38V14H27.4C32.7 14 36.2 17 36.2 21.8C36.2 26.6 32.7 29.6 27.4 29.6H21.6V38H16ZM21.6 25.1H26.9C29.3 25.1 30.7 23.9 30.7 21.8C30.7 19.7 29.3 18.5 26.9 18.5H21.6V25.1Z"
        fill="#FFFFFF"
      />
      <rect x="25" y="33.5" width="13" height="4.5" rx="2.25" fill="#FF6B2C" />
      <circle cx="38" cy="14" r="3.2" fill="#FACC15" />
    </svg>
  );
}

function VehicleIcon({ type }) {
  if (type === "bike") {
    return (
      <svg className="v-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="5.5" cy="17.5" r="3.5" />
        <circle cx="18.5" cy="17.5" r="3.5" />
        <path d="M15 6h3l2 5.5" />
        <path d="M5.5 17.5 10 10h5.5l-3 7.5H5.5Z" />
      </svg>
    );
  }
  if (type === "ev") {
    return (
      <svg className="v-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
      </svg>
    );
  }
  return (
    <svg className="v-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 17H3v-5l2.5-5h13L21 12v5h-2" />
      <circle cx="7.5" cy="17" r="2.2" />
      <circle cx="16.5" cy="17" r="2.2" />
      <path d="M9.7 17h4.6" />
    </svg>
  );
}

function formatTime(isoString) {
  if (!isoString) return "";
  return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function App() {
  const [slots, setSlots] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    occupied: 0,
    available: 0,
    revenue: 0,
    by_type: {
      bike: { total: 8, available: 8 },
      car: { total: 12, available: 12 },
      ev: { total: 6, available: 6 },
    },
  });
  const [plate, setPlate] = useState("");
  const [vehicleType, setVehicleType] = useState("car");
  const [filter, setFilter] = useState("all");
  const [slip, setSlip] = useState(null);
  const [highlightSlot, setHighlightSlot] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadStatus = async () => {
    try {
      const res = await fetch(`${API}/status`);
      const data = await res.json();
      setSlots(data.slots);
      setSummary(data.summary);
    } catch {
      setError("Ticketing service is not responding on port 5000.");
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const flashSlot = (slotId) => {
    setHighlightSlot(slotId);
    setTimeout(() => setHighlightSlot(""), 1300);
  };

  const handlePark = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      const res = await fetch(`${API}/park`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plate, vehicle_type: vehicleType }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error);
      } else {
        setPlate("");
        setSlip({ kind: "ticket", stamp: Date.now(), ...data });
        flashSlot(data.slot_id);
        await loadStatus();
      }
    } catch {
      setError("Could not issue ticket. Make sure the Python server is running.");
    } finally {
      setBusy(false);
    }
  };

  const handleExit = async (plateNumber, slotId) => {
    setError("");

    try {
      const res = await fetch(`${API}/exit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plate: plateNumber }),
      });
      const data = await res.json();

      if (!res.ok) return setError(data.error);
      setSlip({ kind: "receipt", stamp: Date.now(), ...data });
      flashSlot(slotId);
      await loadStatus();
    } catch {
      setError("Could not process checkout. Make sure the Python server is running.");
    }
  };

  const visibleSlots = filter === "all" ? slots : slots.filter((s) => s.type === filter);
  const occupancyPct = summary.total ? Math.round((summary.occupied / summary.total) * 100) : 0;

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <ParkEaseLogo />
          <div>
            <h1>ParkEase</h1>
            <p className="brand-sub">Smart Parking Lot & Ticketing</p>
          </div>
        </div>

        <div className="metrics">
          <div className="metric metric-blue">
            <label>Open Bays</label>
            <strong>{summary.available}<span> / {summary.total}</span></strong>
          </div>
          <div className="metric metric-coral">
            <label>Parked Now</label>
            <strong>{summary.occupied}</strong>
          </div>
          <div className="metric metric-amber">
            <label>Revenue</label>
            <strong>${summary.revenue.toFixed(2)}</strong>
          </div>
        </div>
      </header>

      <main className="layout">
        <aside className="panel checkin-panel">
          <div className="panel-title-row">
            <h2>Entry Gate Check-In</h2>
            <span className="pill-tag">Fast Ticket</span>
          </div>

          <form onSubmit={handlePark} className="checkin-form">
            <label className="field-label" htmlFor="plate-input">License Plate Number</label>
            <input
              id="plate-input"
              type="text"
              placeholder="KHI-4821"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              maxLength={14}
              required
            />

            <span className="field-label">Select Vehicle Category</span>
            <div className="type-picker">
              {VEHICLE_RATES.map((item) => {
                const info = summary.by_type?.[item.id] || { available: 0, total: 0 };
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`type-btn type-${item.id} ${vehicleType === item.id ? "active" : ""}`}
                    onClick={() => setVehicleType(item.id)}
                  >
                    <VehicleIcon type={item.id} />
                    <span className="type-name">{item.label}</span>
                    <small className="type-rate">{item.rate}</small>
                    <em className="type-left">{info.available}/{info.total} free</em>
                  </button>
                );
              })}
            </div>

            {error && <p className="error-banner" key={error}>{error}</p>}

            <button type="submit" className={`primary-btn btn-${vehicleType}`} disabled={busy}>
              {busy ? "Assigning Bay..." : `Issue ${vehicleType.toUpperCase()} Ticket`}
            </button>
          </form>

          {slip && (
            <div className={`slip slip-${slip.kind}`} key={slip.stamp}>
              <div className="slip-head">
                <span>{slip.kind === "receipt" ? "Checkout Receipt" : "Parking Ticket"}</span>
                <strong>{slip.ticket_id}</strong>
              </div>
              <div className="slip-row"><span>License Plate</span><b>{slip.plate}</b></div>
              <div className="slip-row"><span>Assigned Bay</span><b className={`tag-${slip.vehicle_type}`}>{slip.slot_id}</b></div>
              <div className="slip-row"><span>Entry Time</span><b>{formatTime(slip.entry_time)}</b></div>
              {slip.kind === "receipt" && (
                <>
                  <div className="slip-row"><span>Billed Duration</span><b>{slip.billed_hours} hr(s)</b></div>
                  <div className="slip-total">
                    <span>Amount Paid</span>
                    <strong>${slip.fee.toFixed(2)}</strong>
                  </div>
                </>
              )}
            </div>
          )}
        </aside>

        <section className="panel bays-panel">
          <div className="panel-head">
            <div>
              <h2>Live Parking Floor</h2>
              <p className="hint">26 zoned bays across Bikes, Cars, and EV charging lanes.</p>
            </div>
            <div className="filter-bar">
              {FILTERS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`filter-btn filter-${tab.id} ${filter === tab.id ? "active" : ""}`}
                  onClick={() => setFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="occupancy-strip">
            <div className="occupancy-labels">
              <span>Floor Occupancy</span>
              <strong>{occupancyPct}% Full</strong>
            </div>
            <div className="occupancy-track">
              <div className="occupancy-fill" style={{ width: `${occupancyPct}%` }} />
            </div>
          </div>

          <div className="bay-grid">
            {visibleSlots.map((slot, idx) => {
              const occupied = Boolean(slot.plate);
              const isFlashing = highlightSlot === slot.id;
              return (
                <div
                  key={slot.id}
                  style={{ animationDelay: `${Math.min(idx * 24, 360)}ms` }}
                  className={`bay-card zone-${slot.type} ${occupied ? "occupied" : "free"} ${isFlashing ? "flash" : ""}`}
                >
                  <div className="bay-top">
                    <span className="bay-id">{slot.id}</span>
                    <span className={`bay-badge badge-${slot.type}`}>
                      <VehicleIcon type={slot.type} />
                      {slot.type.toUpperCase()}
                    </span>
                  </div>

                  {occupied ? (
                    <div className="bay-occupied-body">
                      <div className="plate-tag">{slot.plate}</div>
                      <div className="bay-meta">Checked in {formatTime(slot.entry_time)}</div>
                      <button
                        className="exit-btn"
                        onClick={() => handleExit(slot.plate, slot.id)}
                      >
                        Check Out & Pay
                      </button>
                    </div>
                  ) : (
                    <div className="free-label">Open Bay</div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
