import os
import glob
import time
import random
from pathlib import Path
from zoneinfo import ZoneInfo
import kagglehub
import pandas as pd
from datetime import datetime, timezone, timedelta
from supabase import create_client, Client
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
env_path = ROOT_DIR / ".env"

if env_path.exists():
    with open(env_path, "r", encoding="utf-8-sig") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, val = line.split("=", 1)
                os.environ[key.strip()] = val.strip().strip('"').strip("'")
else:
    load_dotenv(ROOT_DIR / ".env.local")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL")
SUPABASE_KEY = os.getenv("VITE_SUPABASE_PUBLISHABLE_KEY")
IST = ZoneInfo("Asia/Kolkata")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


def load_kaggle_datasets():
    """Load Kaggle UCI dataset and split into occupied (9-5) and unoccupied (5-9) pools."""
    print("Kaggle se dataset download/load ho raha hai...")
    path = kagglehub.dataset_download("robmarkcole/occupancy-detection-data-set-uci")

    files = (
        glob.glob(os.path.join(path, "*training*"))
        or glob.glob(os.path.join(path, "*.txt"))
        + glob.glob(os.path.join(path, "*.csv"))
    )
    if not files:
        raise FileNotFoundError(f"Dataset file nahi mili: {path}")

    df = pd.read_csv(files[0])
    occupied_df = df[df["Occupancy"] == 1].reset_index(drop=True)
    unoccupied_df = df[df["Occupancy"] == 0].reset_index(drop=True)

    print(
        f"Dataset ready: {len(occupied_df)} occupied rows (9 AM–5 PM) | "
        f"{len(unoccupied_df)} unoccupied rows (5 PM–9 AM)"
    )
    return occupied_df, unoccupied_df


OCC_DF, UNOCC_DF = load_kaggle_datasets()


def initialize_room_pointers():
    response = supabase.table("Rooms").select("id, capacity").execute()
    rooms = response.data or []

    room_pointers = {}
    for index, room in enumerate(rooms):
        is_scheduled_class = (index % 4) != 0  # ~75% rooms active during 9-5
        room_pointers[room["id"]] = {
            "occ_idx": (index * 23) % len(OCC_DF),
            "unocc_idx": (index * 71) % len(UNOCC_DF),
            "capacity": room.get("capacity") or 40,
            "scheduled_class": is_scheduled_class,
        }
    print(f"Total {len(room_pointers)} rooms initialized.")
    return room_pointers


def build_room_reading(room_id: str, info: dict, target_ist: datetime, target_iso: str) -> dict:
    """Generate a single realistic Kaggle-backed telemetry reading for a given IST timestamp."""
    cap = info["capacity"]
    is_weekday = target_ist.weekday() < 5  # Mon-Fri (Saturday/Sunday lighter or zero)
    is_campus_hours = (9 <= target_ist.hour < 17) and is_weekday

    if is_campus_hours and info["scheduled_class"]:
        row = OCC_DF.iloc[info["occ_idx"]]
        info["occ_idx"] = (info["occ_idx"] + 1) % len(OCC_DF)

        # Peak occupancy between 10 AM and 3 PM; slightly lighter at 9 AM & 4 PM
        peak_factor = 1.0 if 10 <= target_ist.hour <= 15 else 0.70
        min_occ = max(1, int(cap * 0.40 * peak_factor))
        max_occ = max(min_occ + 1, int(cap * 0.90 * peak_factor))
        occupancy = random.randint(min_occ, max_occ)

        base_kw = 0.25
        hvac_and_light_kw = 1.8 + (occupancy * 0.04)
        energy_kw = round(base_kw + hvac_and_light_kw, 2)

        temp_val = max(21.0, min(28.0, round(float(row["Temperature"]) + 2.0, 1)))
        hum_val = max(35.0, min(75.0, round(float(row["Humidity"]) + 15.0, 1)))
        co2_val = max(650, min(1800, int(round(float(row["CO2"])))))
    else:
        row = UNOCC_DF.iloc[info["unocc_idx"]]
        info["unocc_idx"] = (info["unocc_idx"] + 1) % len(UNOCC_DF)

        occupancy = 0
        # 5% of empty rooms have lights/AC accidentally left on so recommendations trigger
        ghost_waste = random.random() < 0.05
        energy_kw = round(random.uniform(1.4, 2.2), 2) if ghost_waste else round(random.uniform(0.08, 0.18), 2)

        temp_val = max(18.0, min(32.0, round(float(row["Temperature"]), 1)))
        hum_val = max(30.0, min(80.0, round(float(row["Humidity"]) + 12.0, 1)))
        co2_val = max(380, min(520, int(round(float(row["CO2"])))))

    return {
        "room_id": room_id,
        "occupancy": occupancy,
        "temperature": temp_val,
        "humidity": hum_val,
        "co2": co2_val,
        "energy_kw": energy_kw,
        "recorded_at": target_iso,
    }


def backfill_historical_data(room_pointers: dict, days: int = 7):
    """Populate past 7 days of hourly telemetry if historical data doesn't exist yet."""
    now_utc = datetime.now(timezone.utc)
    cutoff_iso = (now_utc - timedelta(days=days - 1)).isoformat()

    # Check if we already have historical data older than 24 hours
    existing = (
        supabase.table("telemetry_readings")
        .select("id")
        .lt("recorded_at", cutoff_iso)
        .limit(1)
        .execute()
    )
    if existing.data:
        print("Historical analytics data already available in database. Skipping backfill.")
        return

    print(f"Generating {days} days of historical hourly telemetry for Analytics & Reports...")
    start_utc = now_utc - timedelta(days=days)
    current_utc = start_utc.replace(minute=0, second=0, microsecond=0)

    batch = []
    total_inserted = 0

    while current_utc < now_utc:
        current_ist = current_utc.astimezone(IST)
        iso_str = current_utc.isoformat()

        for room_id, info in room_pointers.items():
            batch.append(build_room_reading(room_id, info, current_ist, iso_str))

        # Insert in chunks of 1,000 rows to avoid payload size limits
        if len(batch) >= 1000:
            supabase.table("telemetry_readings").insert(batch, returning="minimal").execute()
            total_inserted += len(batch)
            batch = []

        current_utc += timedelta(hours=1)

    if batch:
        supabase.table("telemetry_readings").insert(batch, returning="minimal").execute()
        total_inserted += len(batch)

    print(f"Backfill complete: {total_inserted} historical readings inserted for analysis!")


def run_kaggle_replay():
    room_pointers = initialize_room_pointers()
    if not room_pointers:
        print("Database mein rooms nahi mile.")
        return

    # Ensure 7 days of historical 9-to-5 & 5-to-9 data exists for Analytics
    backfill_historical_data(room_pointers, days=7)

    print("Live streaming shuru (9 AM - 5 PM Active | 5 PM - 9 AM Zero Occupancy)...")
    while True:
        now_utc = datetime.now(timezone.utc)
        now_ist = now_utc.astimezone(IST)
        now_iso = now_utc.isoformat()

        payload = [
            build_room_reading(room_id, info, now_ist, now_iso)
            for room_id, info in room_pointers.items()
        ]

        try:
            supabase.table("telemetry_readings").insert(payload, returning="minimal").execute()
            total_occ = sum(r["occupancy"] for r in payload)
            total_kw = round(sum(r["energy_kw"] for r in payload), 1)
            is_active = (9 <= now_ist.hour < 17) and (now_ist.weekday() < 5)
            mode_label = "DAYTIME (9-5 ACTIVE)" if is_active else "AFTER-HOURS (0 OCC)"
            print(
                f"[{now_ist.strftime('%H:%M:%S')} IST | {mode_label}] "
                f"Rooms: {len(payload)} | Students: {total_occ} | Load: {total_kw} kW"
            )
        except Exception as e:
            print(f"Data bhejne mein error aaya: {e}")

        time.sleep(30)


if __name__ == "__main__":
    run_kaggle_replay()