from abc import ABC, abstractmethod
from datetime import datetime
import math
import uuid
from flask import Flask, jsonify, request
from flask_cors import CORS


# ============================================================
# 1. STRATEGY PATTERN — Interchangeable Fee Calculation Rules
# ============================================================
class FeeStrategy(ABC):
    @abstractmethod
    def calculate(self, hours: int) -> float:
        pass


class BikeFeeStrategy(FeeStrategy):
    def calculate(self, hours: int) -> float:
        return hours * 2.0  # $2/hr


class CarFeeStrategy(FeeStrategy):
    def calculate(self, hours: int) -> float:
        return hours * 5.0  # $5/hr


class EVFeeStrategy(FeeStrategy):
    def calculate(self, hours: int) -> float:
        return (hours * 4.0) + 2.0  # $4/hr + $2 flat charging fee


# ============================================================
# 2. SINGLETON PATTERN — Single Shared Parking Lot State
# ============================================================
class ParkingLotManager:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialize()
        return cls._instance

    def _initialize(self):
        # 26 total bays: 8 Bike, 12 Car, 6 EV
        self.slots = (
            [{"id": f"B-{i:02d}", "type": "bike", "plate": None, "entry_time": None} for i in range(1, 9)]
            + [{"id": f"C-{i:02d}", "type": "car", "plate": None, "entry_time": None} for i in range(1, 13)]
            + [{"id": f"E-{i:02d}", "type": "ev", "plate": None, "entry_time": None} for i in range(1, 7)]
        )
        self.active_tickets = {}
        self.total_revenue = 0.0

    def find_free_slot(self, vehicle_type: str):
        return next(
            (slot for slot in self.slots if slot["type"] == vehicle_type and slot["plate"] is None),
            None,
        )

    def release_slot(self, slot_id: str):
        for slot in self.slots:
            if slot["id"] == slot_id:
                slot["plate"] = None
                slot["entry_time"] = None
                break


# ============================================================
# 3. FACADE PATTERN — Unified Entry, Exit & Status Interface
# ============================================================
class ParkingFacade:
    STRATEGIES = {
        "bike": BikeFeeStrategy(),
        "car": CarFeeStrategy(),
        "ev": EVFeeStrategy(),
    }

    def __init__(self):
        self.manager = ParkingLotManager()

    def park_vehicle(self, plate: str, vehicle_type: str):
        plate = plate.strip().upper()
        vehicle_type = vehicle_type.strip().lower()

        if not plate:
            raise ValueError("Please enter a license plate number.")
        if vehicle_type not in self.STRATEGIES:
            raise ValueError("Invalid vehicle category.")
        if plate in self.manager.active_tickets:
            raise ValueError(f"Vehicle {plate} is already parked in the lot.")

        slot = self.manager.find_free_slot(vehicle_type)
        if not slot:
            raise ValueError(f"All {vehicle_type.upper()} bays are currently occupied.")

        entry_time = datetime.now().isoformat(timespec="seconds")
        slot["plate"] = plate
        slot["entry_time"] = entry_time

        ticket = {
            "ticket_id": f"PK-{uuid.uuid4().hex[:6].upper()}",
            "plate": plate,
            "vehicle_type": vehicle_type,
            "slot_id": slot["id"],
            "entry_time": entry_time,
        }
        self.manager.active_tickets[plate] = ticket
        return ticket

    def exit_vehicle(self, plate: str):
        plate = plate.strip().upper()
        ticket = self.manager.active_tickets.pop(plate, None)
        if not ticket:
            raise ValueError(f"No active parking ticket found for {plate}.")

        entry_dt = datetime.fromisoformat(ticket["entry_time"])
        exit_dt = datetime.now()
        elapsed_hours = (exit_dt - entry_dt).total_seconds() / 3600
        billed_hours = max(1, math.ceil(elapsed_hours))

        fee = self.STRATEGIES[ticket["vehicle_type"]].calculate(billed_hours)

        self.manager.release_slot(ticket["slot_id"])
        self.manager.total_revenue += fee

        return {
            **ticket,
            "exit_time": exit_dt.isoformat(timespec="seconds"),
            "billed_hours": billed_hours,
            "fee": round(fee, 2),
        }

    def get_status(self):
        occupied = sum(1 for slot in self.manager.slots if slot["plate"] is not None)
        total = len(self.manager.slots)
        by_type = {}
        for vtype in ("bike", "car", "ev"):
            group = [s for s in self.manager.slots if s["type"] == vtype]
            free_count = sum(1 for s in group if s["plate"] is None)
            by_type[vtype] = {"total": len(group), "available": free_count}

        return {
            "slots": self.manager.slots,
            "summary": {
                "total": total,
                "occupied": occupied,
                "available": total - occupied,
                "revenue": round(self.manager.total_revenue, 2),
                "by_type": by_type,
            },
        }


# ============================================================
# FLASK REST API
# ============================================================
app = Flask(__name__)
CORS(app)
facade = ParkingFacade()


@app.get("/api/status")
def get_status():
    return jsonify(facade.get_status())


@app.post("/api/park")
def park():
    data = request.get_json(silent=True) or {}
    try:
        ticket = facade.park_vehicle(data.get("plate", ""), data.get("vehicle_type", "car"))
        return jsonify(ticket), 201
    except ValueError as err:
        return jsonify({"error": str(err)}), 400


@app.post("/api/exit")
def exit_lot():
    data = request.get_json(silent=True) or {}
    try:
        receipt = facade.exit_vehicle(data.get("plate", ""))
        return jsonify(receipt), 200
    except ValueError as err:
        return jsonify({"error": str(err)}), 400


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
