# ParkEase — Smart Parking Lot & Ticketing System

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1.0-000000?logo=flask&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=0F172A)
![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?logo=vite&logoColor=white)
![Architecture](https://img.shields.io/badge/Design%20Patterns-Singleton%20%7C%20Strategy%20%7C%20Facade-2563EB)
![Storage](https://img.shields.io/badge/Storage-In--Memory-64748B)

> A full-stack parking management system that issues entry tickets, tracks live bay occupancy, calculates fees with interchangeable pricing strategies, and prints checkout receipts — built to demonstrate three Gang of Four design patterns in a deliberately small, readable codebase.

---

## Table of Contents

1. [Overview](#overview)
2. [Key Features](#key-features)
3. [Tech Stack](#tech-stack)
4. [System Architecture](#system-architecture)
5. [Design Patterns in Depth](#design-patterns-in-depth)
6. [UML Class Diagram](#uml-class-diagram)
7. [Backend: What It Does](#backend-what-it-does)
8. [Frontend: What It Does](#frontend-what-it-does)
9. [Parking Zones & Pricing Rules](#parking-zones--pricing-rules)
10. [How the System Works at Runtime](#how-the-system-works-at-runtime)
11. [Project Structure](#project-structure)
12. [REST API Reference](#rest-api-reference)
13. [Getting Started](#getting-started)
14. [Demo Walkthrough](#demo-walkthrough)
15. [Testing the API Manually](#testing-the-api-manually)
16. [Troubleshooting](#troubleshooting)
17. [Persistence & Extensibility](#persistence--extensibility)
18. [Known Limitations & Future Work](#known-limitations--future-work)
19. [Author & Context](#author--context)

---

## Overview

**ParkEase** simulates a small, zoned parking facility with **26 bays** split across three zones: **Bike**, **Car**, and **EV Charging**. A parking attendant (the end user of the dashboard) can:

- Check a vehicle in and receive a unique entry ticket.
- Watch the lot's live occupancy, per-zone availability, and revenue.
- Check a vehicle out, have the fee calculated automatically, and receive an itemized receipt.

The project is split into two independent halves that communicate only through a JSON REST API:

| Half | Technology | Responsibility |
| :--- | :--- | :--- |
| **Backend** | Python, Flask, Flask-CORS | Owns all business logic and all state: bays, tickets, pricing, revenue. |
| **Frontend** | React 18, Vite 6 | Presents the lot visually, collects user input, calls the API, and renders tickets and receipts. |

The backend is the **single source of truth**. The frontend never calculates fees, assigns bays, or decides whether a check-in is valid — it only asks the backend and displays the answer.

---

## Key Features

- **26 Zoned Parking Bays** — Dedicated slots for Bike (`Zone B`), Car (`Zone C`), and EV Charging (`Zone E`) with live availability counters.
- **Automated Ticketing & Receipts** — Generates unique `PK-XXXXXX` tickets at check-in and itemized receipts (billed duration + fee) at checkout.
- **Dynamic Fee Calculation** — Category-specific hourly rates (plus a flat EV charging fee) applied through interchangeable pricing strategies.
- **Duplicate & Capacity Protection** — A plate that is already parked cannot be checked in again, and a full zone rejects new vehicles.
- **Interactive Light-Mode UI** — Color-coded bay tiles, a live occupancy progress bar, category filter tabs, animated bay highlights, and instant input validation feedback.
- **Zero-Bloat Architecture** — No database or external services required; the entire repository is 2 folders and 8 files.
- **Pattern-Driven Design** — One Creational (Singleton), one Behavioral (Strategy), and one Structural (Facade) pattern, each solving a concrete problem in the system.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| Backend language | Python 3.10+ | Business logic and design-pattern implementation |
| Backend framework | Flask 3.1.0 | HTTP routing and JSON responses |
| Cross-origin support | Flask-CORS | Lets the Vite dev server (port 5173) call the Flask API (port 5000) |
| Frontend library | React 18.3 | Component-based UI and state management |
| Build tool | Vite 6.0 | Fast dev server with hot module replacement |
| Styling | Plain CSS (`App.css`) | Light-mode design tokens, zone colors, keyframe animations |
| Typography | Google Fonts — Bricolage Grotesque, Plus Jakarta Sans, Space Mono | Headings, body text, and ticket/receipt monospace styling |
| Persistence | In-memory (Python objects) | Keeps the focus on architecture, not database setup |

---

## System Architecture

ParkEase uses a **layered, client–server architecture**. Each layer talks only to the layer directly beneath it.

```mermaid
flowchart TB
    User(["Parking Attendant (Browser)"])

    subgraph FE ["Frontend - React + Vite (port 5173)"]
        UI["App.jsx: dashboard, check-in form, bay grid, ticket and receipt slips"]
        CSS["App.css: design tokens, zone colors, animations"]
    end

    subgraph BE ["Backend - Flask (port 5000)"]
        API["Flask REST API: /api/status, /api/park, /api/exit"]
        Facade["ParkingFacade (Facade pattern)"]
        Strat["FeeStrategy family (Strategy pattern)"]
        Manager[("ParkingLotManager (Singleton): bays, active tickets, revenue")]
    end

    User --> UI
    UI -- "HTTP + JSON" --> API
    API --> Facade
    Facade --> Manager
    Facade --> Strat
```

### Layer responsibilities

| Layer | Component | Knows about | Does **not** know about |
| :--- | :--- | :--- | :--- |
| Presentation | React `App.jsx` / `App.css` | The REST API contract | Pricing formulas, slot allocation, ticket generation |
| Transport | Flask routes | HTTP, JSON, status codes | How bays are allocated or fees computed |
| Application | `ParkingFacade` | Workflow of check-in / check-out | HTTP details, UI details |
| Domain | `FeeStrategy` classes | A single pricing formula each | Slots, tickets, HTTP |
| State | `ParkingLotManager` | Bays, active tickets, revenue | Pricing, HTTP |

This separation means any one layer can change without breaking the others — for example, adding SQLite touches only `ParkingLotManager`, and adding a new vehicle type touches only a new strategy class and one registry entry.

---

## Design Patterns in Depth

All business logic lives in `backend/app.py`, organized around three Gang of Four patterns.

| Pattern | Category | Implementation | Architectural Role |
| :--- | :--- | :--- | :--- |
| **Singleton** | Creational | `ParkingLotManager` | Guarantees one shared source of truth for all 26 bays, active tickets, and cumulative revenue via `__new__(cls)`. |
| **Strategy** | Behavioral | `FeeStrategy` → `BikeFeeStrategy`, `CarFeeStrategy`, `EVFeeStrategy` | Encapsulates interchangeable fee formulas behind an abstract `calculate(hours)` interface, eliminating `if/elif` branching at checkout. |
| **Facade** | Structural | `ParkingFacade` | Exposes `park_vehicle()`, `exit_vehicle()`, and `get_status()` while hiding slot allocation, ticket generation, strategy selection, and bay release from the Flask layer. |

### 1. Singleton — `ParkingLotManager`

**Problem:** There is exactly one physical parking lot. If two parts of the code each created their own manager, they would hold different bay lists and the system would double-book spaces or lose revenue totals.

**Solution:** `__new__(cls)` checks a class-level `_instance`. The first call creates the object and runs `_initialize()` (which builds the 26 bays); every later call returns the same object.

```python
# Simplified for illustration — see backend/app.py for the real implementation
class ParkingLotManager:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialize()   # build bays, tickets dict, revenue counter
        return cls._instance
```

**What it owns:**

| Attribute | Type | Meaning |
| :--- | :--- | :--- |
| `slots` | `list` | The 26 bay records (`id`, `type`, `plate`, `entry_time`) |
| `active_tickets` | `dict` | Tickets for vehicles currently parked |
| `total_revenue` | `float` | Sum of all fees collected since startup |

**What it can do:** `find_free_slot(vehicle_type)` returns the first available bay in the matching zone, and `release_slot(slot_id)` frees a bay at checkout.

### 2. Strategy — `FeeStrategy` family

**Problem:** Each vehicle type is billed differently. A naive implementation would use a growing `if vehicle_type == "bike": ... elif ...` block inside the checkout code, which must be edited every time pricing changes.

**Solution:** Each pricing rule becomes its own class implementing the same `calculate(hours)` method. The checkout code just asks the right strategy for a number and never looks at the formula.

```python
# Simplified for illustration
class FeeStrategy(ABC):
    @abstractmethod
    def calculate(self, hours: int) -> float: ...

# Bike  -> hours * 2.00
# Car   -> hours * 5.00
# EV    -> hours * 4.00 + 2.00   (flat charging fee)
```

At checkout the Facade does the equivalent of:

```python
strategy = STRATEGIES[vehicle_type]   # Bike / Car / EV strategy
fee = strategy.calculate(billed_hours)
```

### 3. Facade — `ParkingFacade`

**Problem:** Checking a vehicle in involves several coordinated steps — validation, finding a bay, generating a ticket ID, recording the ticket, marking the bay occupied. Exposing all of that to the Flask routes would make them long and tightly coupled to the domain.

**Solution:** `ParkingFacade` offers three simple operations. Each Flask route is only a few lines: parse JSON, call the facade, return JSON.

| Facade method | Used by | Hides |
| :--- | :--- | :--- |
| `park_vehicle(plate, vehicle_type)` | `POST /api/park` | Validation, duplicate check, slot search, ticket creation, slot assignment |
| `exit_vehicle(plate)` | `POST /api/exit` | Ticket lookup, duration rounding, strategy selection, fee calculation, slot release, revenue update |
| `get_status()` | `GET /api/status` | Assembling the slot list and the summary counters |

The facade also holds the `STRATEGIES` registry (a class-level dictionary mapping vehicle type → fee strategy) and a reference to the singleton `manager`.

### How the patterns work together

```text
HTTP request ──► Flask route ──► ParkingFacade ──┬─► ParkingLotManager (Singleton)  : find / release bays, store tickets
                                                 └─► FeeStrategy (Strategy)         : compute the fee
```

---

## UML Class Diagram

```mermaid
classDiagram
    class FlaskAPI {
        <<REST API>>
        +get_status() JSON
        +park() JSON
        +exit_lot() JSON
    }

    class ParkingFacade {
        <<facade>>
        +STRATEGIES : dict$
        +manager : ParkingLotManager
        +__init__()
        +park_vehicle(plate: str, vehicle_type: str) dict
        +exit_vehicle(plate: str) dict
        +get_status() dict
    }

    class ParkingLotManager {
        <<singleton>>
        -_instance : ParkingLotManager$
        +slots : list
        +active_tickets : dict
        +total_revenue : float
        +__new__(cls) ParkingLotManager$
        -_initialize() None
        +find_free_slot(vehicle_type: str) dict
        +release_slot(slot_id: str) None
    }

    class FeeStrategy {
        <<abstract>>
        +calculate(hours: int) float*
    }

    class BikeFeeStrategy {
        +calculate(hours: int) float
    }

    class CarFeeStrategy {
        +calculate(hours: int) float
    }

    class EVFeeStrategy {
        +calculate(hours: int) float
    }

    FlaskAPI --> ParkingFacade : delegates HTTP requests
    ParkingFacade --> ParkingLotManager : accesses Singleton state
    ParkingLotManager --> ParkingLotManager : _instance
    ParkingFacade o--> FeeStrategy : selects pricing rule
    FeeStrategy <|-- BikeFeeStrategy
    FeeStrategy <|-- CarFeeStrategy
    FeeStrategy <|-- EVFeeStrategy
```

---

## Backend: What It Does

The backend (`backend/app.py`) is a single Flask application that holds **all business rules and all data**.

### Responsibilities

1. **Initialize the lot on startup** — The first time `ParkingLotManager()` is created, it builds 26 empty bays (8 bike, 12 car, 6 EV) and sets revenue to zero.
2. **Serve three REST endpoints** — status, park, and exit (see [REST API Reference](#rest-api-reference)).
3. **Validate every check-in** — A request is rejected with `400 Bad Request` if:
   - the license plate is missing,
   - the vehicle category is not one of `bike`, `car`, `ev`,
   - the plate is already parked in the lot, or
   - every bay in the requested zone is occupied.
4. **Allocate a bay** — The first free bay in the matching zone is assigned (so the first car receives `C-01`, the second `C-02`, and so on).
5. **Generate a ticket** — A unique `PK-XXXXXX` ticket ID is created and stored in `active_tickets` together with the plate, vehicle type, bay ID, and entry timestamp.
6. **Bill on exit** — Elapsed time is rounded **up** to whole hours (minimum 1), the correct `FeeStrategy` is selected, and the fee is computed.
7. **Release the bay and record revenue** — The bay becomes available again, the ticket is removed from `active_tickets`, and the fee is added to `total_revenue`.
8. **Report live status** — Returns every bay's current state and a summary of totals, availability per zone, and revenue.
9. **Allow cross-origin requests** — Flask-CORS lets the React dev server (a different origin) call the API from the browser.

### Data shapes

**Bay (slot) record**

```json
{
  "id": "C-01",
  "type": "car",
  "plate": "KHI-4821",
  "entry_time": "2026-12-20T12:45:10"
}
```

A free bay has `"plate": null` and `"entry_time": null`.

**Active ticket**

```json
{
  "ticket_id": "PK-7A9C12",
  "plate": "KHI-4821",
  "vehicle_type": "car",
  "slot_id": "C-01",
  "entry_time": "2026-12-20T12:45:10"
}
```

Timestamps use ISO 8601 format.

### What the backend deliberately does **not** do

- It does not render any UI.
- It does not write to disk or a database (state lives in memory only).
- It does not authenticate users (the project scope is design patterns, not security).

---

## Frontend: What It Does

The frontend (`frontend/App.jsx` + `frontend/App.css`) is a **React single-page dashboard** served by the Vite dev server. It is a thin client: it displays what the backend reports and forwards user actions to it.

### Responsibilities

1. **Load the lot state** — On startup it requests `GET /api/status` and renders every bay.
2. **Show lot-wide metrics** — Total / occupied / available bays, accumulated revenue, per-category availability counters, and a live **occupancy progress bar**.
3. **Collect check-in details** — A form with a license plate field and a vehicle-category selector (Bike / Car / EV). The submit button reflects the chosen category (e.g., **Issue CAR Ticket**).
4. **Give instant validation feedback** — Empty plates, unavailable zones, and backend rejections such as duplicate plates are shown to the user immediately instead of failing silently.
5. **Render the bay grid** — Each of the 26 bays is a **color-coded tile** (distinct colors for Bike, Car, and EV zones). Occupied tiles show the parked plate and a **Check Out & Pay** action.
6. **Filter by category** — Tabs let the attendant focus on one zone at a time.
7. **Animate changes** — Newly occupied or released bays are highlighted with keyframe animations so the change is easy to notice.
8. **Display the entry ticket slip** — After a successful check-in: ticket ID, plate, vehicle type, assigned bay, and entry time.
9. **Display the checkout receipt slip** — After a successful checkout: ticket ID, plate, bay, entry and exit times, billed hours, and the fee.
10. **Refresh after every action** — After a check-in or checkout the UI re-syncs with the backend so tiles, counters, the progress bar, and revenue always match the server.

### What the frontend deliberately does **not** do

- It does not compute fees or billed hours.
- It does not choose which bay a vehicle gets.
- It does not generate ticket IDs.
- It does not store any permanent data.

### Styling system (`App.css`)

- **Design tokens** (CSS variables) define the light-mode palette, spacing, and radii.
- **Zone colors** give Bike, Car, and EV bays their own visual identity.
- **Keyframe animations** power the bay highlight and progress-bar transitions.
- **Fonts** (loaded in `index.html`): Bricolage Grotesque for headings, Plus Jakarta Sans for body text, Space Mono for ticket and receipt slips.

---

## Parking Zones & Pricing Rules

| Vehicle Category | Zone & Bay IDs | Capacity | Strategy Class | Rate Formula |
| :--- | :--- | :---: | :--- | :--- |
| **Bike** | `B-01` – `B-08` | 8 bays | `BikeFeeStrategy` | `$2.00 / hour` |
| **Car** | `C-01` – `C-12` | 12 bays | `CarFeeStrategy` | `$5.00 / hour` |
| **EV Bay** | `E-01` – `E-06` | 6 bays | `EVFeeStrategy` | `$4.00 / hour + $2.00` flat charging fee |
| **Total** | **3 Zones** | **26 bays** | — | — |

### Billing rules

- Duration is measured from **check-in** to **checkout**.
- It is **rounded up** to the next whole hour.
- The **minimum billed duration is 1 hour**, even for a stay of a few seconds.
- The EV flat charging fee is added **once per visit**, not per hour.

### Worked examples

| Vehicle | Time parked | Billed hours | Calculation | Fee |
| :--- | :--- | :---: | :--- | ---: |
| Bike | 20 minutes | 1 | 1 × $2.00 | $2.00 |
| Bike | 2 h 10 min | 3 | 3 × $2.00 | $6.00 |
| Car | 7 minutes | 1 | 1 × $5.00 | $5.00 |
| Car | 3 h 00 min | 3 | 3 × $5.00 | $15.00 |
| Car | 3 h 01 min | 4 | 4 × $5.00 | $20.00 |
| EV | 1 hour | 1 | 1 × $4.00 + $2.00 | $6.00 |
| EV | 2 h 30 min | 3 | 3 × $4.00 + $2.00 | $14.00 |

---

## How the System Works at Runtime

This section walks through exactly what happens when someone runs the project and uses it.

### Phase 1 — Starting the backend

1. The user runs `python app.py` inside `backend/`.
2. Python loads the three patterns' classes and the Flask app.
3. `ParkingFacade` is created, which obtains the **single** `ParkingLotManager` instance. The Singleton builds **26 empty bays** and sets revenue to `0.0`.
4. Flask starts listening on **`http://127.0.0.1:5000`** and the `/api` routes become available.

### Phase 2 — Starting the frontend

1. The user runs `npm install` (first time only) and `npm run dev` inside `frontend/`.
2. Vite starts a dev server, typically at **`http://localhost:5173`**.
3. The user opens that URL in a browser. `index.html` loads the fonts and mounts the React app.

### Phase 3 — First screen

1. `App.jsx` calls `GET /api/status`.
2. The backend returns all 26 bays plus the summary (`occupied: 0`, `available: 26`, `revenue: 0.0`).
3. React renders 26 empty, color-coded tiles, zero-filled counters, and an empty occupancy bar.

### Phase 4 — Checking a vehicle in

```mermaid
sequenceDiagram
    actor User as Attendant
    participant UI as React Frontend
    participant API as Flask API
    participant F as ParkingFacade
    participant M as ParkingLotManager

    User->>UI: Enter plate, choose type, click Issue Ticket
    UI->>UI: Basic input validation
    UI->>API: POST /api/park (plate, vehicle_type)
    API->>F: park_vehicle(plate, vehicle_type)
    F->>F: Validate plate and category
    F->>M: Is the plate already parked?
    F->>M: find_free_slot(vehicle_type)
    M-->>F: Free bay (or none)
    F->>M: Mark bay occupied, store ticket in active_tickets
    F-->>API: Ticket data
    API-->>UI: 201 Created + ticket JSON
    UI-->>User: Entry ticket slip, highlighted bay, updated counters
```

If any validation fails (missing plate, invalid category, duplicate plate, full zone), the backend answers with **`400 Bad Request`** and an error message, nothing is changed, and the UI shows the message.

### Phase 5 — Checking a vehicle out

```mermaid
sequenceDiagram
    actor User as Attendant
    participant UI as React Frontend
    participant API as Flask API
    participant F as ParkingFacade
    participant S as FeeStrategy
    participant M as ParkingLotManager

    User->>UI: Click Check Out and Pay on an occupied bay
    UI->>API: POST /api/exit (plate)
    API->>F: exit_vehicle(plate)
    F->>M: Look up active ticket for the plate
    F->>F: Billed hours = ceil(duration), minimum 1
    F->>S: calculate(billed_hours)
    S-->>F: Fee
    F->>M: release_slot(slot_id), remove ticket, add fee to total_revenue
    F-->>API: Receipt data
    API-->>UI: 200 OK + receipt JSON
    UI-->>User: Checkout receipt slip, freed bay, updated revenue
```

### Phase 6 — Ongoing operation

Every check-in and checkout modifies the shared Singleton state. Because the UI re-syncs with `GET /api/status` after each action, the tiles, counters, progress bar, and revenue figure always reflect the server's data.

### Phase 7 — Stopping and restarting

State lives **only in memory**. Stopping the backend (`Ctrl+C`) discards all tickets, parked vehicles, and revenue; the next start begins with an empty lot again.

---

## Project Structure

```text
parkease/
├── README.md                 # Project documentation & architecture guide
├── backend/
│   ├── app.py                # Singleton, Strategy, Facade patterns & Flask REST API
│   └── requirements.txt      # Python dependencies (Flask, Flask-CORS)
└── frontend/
    ├── index.html            # HTML entry point & Google Fonts (Bricolage, Plus Jakarta, Space Mono)
    ├── package.json          # React & Vite configuration and npm scripts
    ├── vite.config.js        # Vite React plugin config
    ├── App.jsx               # Main dashboard, check-in form, bay grid & ticket/receipt slips
    └── App.css               # Light-mode design tokens, zone colors & keyframe animations
```

| File | Role |
| :--- | :--- |
| `backend/app.py` | Everything on the server: the three patterns, validation, and the REST routes |
| `backend/requirements.txt` | Pins Flask and Flask-CORS for `pip install -r` |
| `frontend/index.html` | Page shell, font imports, React mount point |
| `frontend/package.json` | Declares React, ReactDOM, Vite, and the `dev` script |
| `frontend/vite.config.js` | Enables the Vite React plugin |
| `frontend/App.jsx` | All UI logic and components, plus API calls |
| `frontend/App.css` | All styling and animations |

---

## REST API Reference

**Base URL:** `http://127.0.0.1:5000/api`
**Content type:** `application/json` for all request and response bodies.

| Method | Endpoint | Purpose | Success code |
| :--- | :--- | :--- | :---: |
| `GET` | `/api/status` | Live state of all bays plus summary | `200` |
| `POST` | `/api/park` | Check a vehicle in and issue a ticket | `201` |
| `POST` | `/api/exit` | Check a vehicle out and bill it | `200` |

### 1. Get Live Lot Status

- **Endpoint:** `GET /api/status`
- **Response (`200 OK`):**

```json
{
  "slots": [
    { "id": "B-01", "type": "bike", "plate": null, "entry_time": null }
  ],
  "summary": {
    "total": 26,
    "occupied": 0,
    "available": 26,
    "revenue": 0.0,
    "by_type": {
      "bike": { "total": 8, "available": 8 },
      "car": { "total": 12, "available": 12 },
      "ev": { "total": 6, "available": 6 }
    }
  }
}
```

(`slots` contains all 26 bays; one is shown here for brevity.)

### 2. Park a Vehicle (Check-In)

- **Endpoint:** `POST /api/park`
- **Request body:**

```json
{
  "plate": "KHI-4821",
  "vehicle_type": "car"
}
```

- **Response (`201 Created`):**

```json
{
  "ticket_id": "PK-7A9C12",
  "plate": "KHI-4821",
  "vehicle_type": "car",
  "slot_id": "C-01",
  "entry_time": "2026-12-20T12:45:10"
}
```

- **Errors (`400 Bad Request`):**

| Cause | Example trigger |
| :--- | :--- |
| Missing plate | `{"vehicle_type": "car"}` |
| Invalid category | `{"plate": "X-1", "vehicle_type": "truck"}` |
| Duplicate active plate | Parking `KHI-4821` twice |
| Zone full | A 13th car when all 12 car bays are occupied |

### 3. Exit a Vehicle (Check-Out & Billing)

- **Endpoint:** `POST /api/exit`
- **Request body:**

```json
{
  "plate": "KHI-4821"
}
```

- **Response (`200 OK`):**

```json
{
  "ticket_id": "PK-7A9C12",
  "plate": "KHI-4821",
  "vehicle_type": "car",
  "slot_id": "C-01",
  "entry_time": "2026-12-20T12:45:10",
  "exit_time": "2026-12-20T12:52:04",
  "billed_hours": 1,
  "fee": 5.0
}
```

- **Errors:** A plate that is missing or has no active ticket is rejected with an error message and no state is changed.

---

## Getting Started

### Prerequisites

| Tool | Minimum version | Check with |
| :--- | :--- | :--- |
| Python | 3.10+ | `python --version` |
| pip | any recent | `pip --version` |
| Node.js | 18+ | `node --version` |
| npm | bundled with Node | `npm --version` |

### 1. Get the code

```bash
git clone <your-repository-url> parkease
cd parkease
```

### 2. Run the Python backend

```bash
cd backend

# (Recommended) create and activate a virtual environment
python -m venv venv
source venv/bin/activate        # macOS / Linux
venv\Scripts\activate           # Windows

pip install -r requirements.txt
python app.py
```

The API server starts at **`http://127.0.0.1:5000`**. Leave this terminal open.

### 3. Run the React frontend

Open a **second** terminal window:

```bash
cd parkease/frontend
npm install
npm run dev
```

Vite prints a local URL — typically **`http://localhost:5173`**. Open it in your browser.

### 4. Verify everything is connected

- Visit `http://127.0.0.1:5000/api/status` in a browser — you should see JSON with 26 slots.
- The dashboard at `http://localhost:5173` should show 26 empty bays, `0` occupied, and `$0.00` revenue.

> **Both servers must be running at the same time.** The frontend cannot display anything useful without the backend.

---

## Demo Walkthrough

1. **Check in a car** — Enter `KHI-4821`, choose **Car**, and click **Issue CAR Ticket**. Bay `C-01` is allocated and an entry ticket slip appears.
2. **Check in other categories** — Park a **Bike** (e.g., `BIK-104`) and an **EV** (e.g., `EV-909`) to see zone-specific colors, updated category counters, and the animated occupancy bar.
3. **Test duplicate protection** — Try to check in `KHI-4821` again; the system rejects it with a validation message.
4. **Use the filter tabs** — Switch between categories to focus on one zone's bays.
5. **Check out** — Click **Check Out & Pay** on any occupied bay. The matching `FeeStrategy` runs, the receipt slip shows billed hours and the fee, the bay is released, and total revenue increases.
6. **Fill a zone (optional)** — Park 6 EVs, then try a 7th to see the "zone full" rejection.

---

## Testing the API Manually

You can exercise the backend without the frontend using `curl` (or Postman):

```bash
# Lot status
curl http://127.0.0.1:5000/api/status

# Check in a car
curl -X POST http://127.0.0.1:5000/api/park \
  -H "Content-Type: application/json" \
  -d '{"plate": "KHI-4821", "vehicle_type": "car"}'

# Check out the same car
curl -X POST http://127.0.0.1:5000/api/exit \
  -H "Content-Type: application/json" \
  -d '{"plate": "KHI-4821"}'
```

> **Windows PowerShell:** use `curl.exe` instead of `curl`, or use Postman, because PowerShell aliases `curl` to a different command.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| :--- | :--- | :--- |
| Dashboard loads but shows no bays or a connection error | Backend is not running or is on a different port | Start `python app.py` and confirm `http://127.0.0.1:5000/api/status` responds |
| Browser console shows a CORS error | Flask-CORS not installed | Run `pip install -r requirements.txt` again in the backend environment |
| `Address already in use` on port 5000 | Another program holds port 5000 (e.g., macOS AirPlay Receiver) | Stop that program, or change the port in `app.py` and update the API base URL in `App.jsx` |
| `ModuleNotFoundError: flask` | Dependencies not installed in the active environment | Activate your virtual environment, then `pip install -r requirements.txt` |
| `npm install` fails or `npm run dev` errors | Node.js older than 18 | Upgrade Node.js to 18 or newer |
| All parked vehicles and revenue vanished | Backend was restarted; storage is in-memory | Expected behavior — see [Persistence & Extensibility](#persistence--extensibility) |
| "Zone full" when bays look free in another zone | Zones are independent | A car can only use `C` bays, a bike only `B`, an EV only `E` |

---

## Persistence & Extensibility

### Persistence

- **In-memory state:** Bays, active tickets, and revenue are stored inside the `ParkingLotManager` Singleton, keeping the project focused on design patterns with zero database overhead.
- **Adding a database later:** SQLite (or any store) can be introduced **strictly inside `ParkingLotManager`** without changing the Facade, the Strategies, the REST API, or the React frontend.

### Open/Closed extensibility

To add a new vehicle category, for example trucks:

1. Create `TruckFeeStrategy(FeeStrategy)` with its own `calculate(hours)` formula.
2. Register it in `ParkingFacade.STRATEGIES`.
3. Add the new bays/zone to the manager's initialization.
4. Add the new category to the frontend selector and filter tabs.

The checkout logic itself does **not** need to be modified, which is the Open/Closed Principle in action: the system is open for extension and closed for modification.

### Design principles demonstrated

| Principle | Where it shows up |
| :--- | :--- |
| Single Responsibility | Routes handle HTTP only; the Facade orchestrates; strategies price; the manager stores state |
| Open/Closed | New pricing rules are added as new classes, not by editing existing logic |
| Low coupling | The frontend depends only on the REST contract |
| Encapsulation | Callers never touch slot lists or ticket dictionaries directly |

---

## Known Limitations & Future Work

**Current limitations**

- Data is lost whenever the backend restarts.
- The built-in Flask development server is intended for development, not production.
- The Singleton lives inside one process; running multiple worker processes would give each worker its own separate lot.
- There is no authentication or user roles.
- Prices and zone sizes are fixed in code rather than configurable at runtime.

**Possible improvements**

- Persist data with SQLite or PostgreSQL inside `ParkingLotManager`.
- Add an admin view with revenue history and ticket logs.
- Add automated tests (e.g., `pytest` for strategies and the facade).
- Add configurable pricing and peak-hour or weekend rates as new strategies.
- Add reservations, license-plate recognition, or payment integration.

---

## Author & Context

Built by **Muhammad Bin Ismail** as a **Software Design & Architecture** course project to demonstrate the Singleton, Strategy, and Facade design patterns in a complete, runnable full-stack application.
