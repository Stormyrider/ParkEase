# ParkEase — Smart Parking Lot & Ticketing System

A clean Software Design & Architecture course project built with **Python (Flask)** and **React (Vite)**, implementing three core GoF design patterns across 26 color-coded parking bays (8 Bikes, 12 Cars, 6 EVs).

## Design Patterns Applied

1. **Singleton (Creational) — `ParkingLotManager`**
   Ensures one single shared manager holds all 26 parking bays, active tickets, and revenue across the backend.
2. **Strategy (Behavioral) — `FeeStrategy` (`BikeFeeStrategy`, `CarFeeStrategy`, `EVFeeStrategy`)**
   Encapsulates vehicle-specific pricing formulas so rates can be swapped or expanded without touching checkout logic.
3. **Facade (Structural) — `ParkingFacade`**
   Exposes simple `park_vehicle()`, `exit_vehicle()`, and `get_status()` methods that hide slot lookup, ticketing, billing, and bay release from the REST API layer.

## Project Structure (2 folders, 8 files)

```
parkease/
├── README.md
├── backend/
│   ├── app.py
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── App.jsx
    └── App.css
```

## How to Run

### 1. Start the Python Backend
```bash
cd backend
pip install -r requirements.txt
python app.py
```
Runs at `http://127.0.0.1:5000`.

### 2. Start the React Frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the local URL shown in the terminal (usually `http://localhost:5173`).
