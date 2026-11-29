# CampusTwin EnergyMind

**Interactive 3D Spatial Digital Twin & Smart Campus Energy Management System**  
*IILM University, Greater Noida*

CampusTwin EnergyMind is a cloud-native, role-based Digital Twin platform designed to monitor, analyze, and optimize room-level occupancy, electrical power consumption, and indoor air quality ($\text{CO}_2$, temperature, and humidity) across **91 rooms** spanning three academic buildings: **SVH**, **Engineering Block (ENG)**, and **Law Block (LAW)**.

---

## Key Features

* **3-Level Interactive 3D Digital Twin (`Three.js` / `@react-three/fiber`):**
  * **Campus Exterior View:** Real-time architectural overview of SVH, Engineering, and Law blocks with color-coded telemetry layers (Occupancy, Energy Load, Indoor Climate, and Active Alerts).
  * **Exploded 3D Floors View:** Double-click any building to inspect stacked floor slabs with live headcount badges and alert indicators.
  * **3D Classroom Cutaway View:** Drill down into individual floors to view room-by-room 3D layouts, live occupant indicators, and status-coded floor tiles.
* **Occupancy-Correlated Wastage Detection:** Cross-checks live electrical load ($\text{kW}$) against room occupancy to detect **Idle Energy Waste** (HVAC/lighting running in empty classrooms) and unhealthy $\text{CO}_2$ buildup ($> 1200\text{ ppm}$).
* **Real-Time Alert Popups (`Supabase Realtime`):** Instant WebSocket-driven toast notifications in the bottom-right corner whenever critical $\text{CO}_2$ or energy thresholds are breached, complete with one-click 3D room inspection.
* **Working Hours vs. After-Hours Analytics:** Compares 9 AM – 5 PM operational demand against after-hours standby consumption and identifies peak/underutilized rooms.
* **Role-Based Access Control & Building Scoping:** Passwordless Email OTP authentication restricting users by operational role (*Facility Administrator*, *Energy Manager*, *Operations Staff*, *Read-Only*) and assigned campus block.
* **Instant Audit Reporting (`jsPDF`):** One-click export of daily, weekly, or monthly energy and environmental audit reports in **PDF** and **CSV** formats.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS, Lucide Icons |
| **3D Visualization** | Three.js, `@react-three/fiber`, `@react-three/drei` |
| **Backend & Database** | Supabase (PostgreSQL, Realtime WebSockets, RPCs, Row-Level Security) |
| **Authentication** | Supabase Passwordless Email OTP |
| **Reporting** | `jsPDF` (PDF Audit Exports), CSV Generator |

---

## System Architecture

```text
[IoT Sensors / Telemetry Simulator]
               │
               ▼
   [Supabase PostgreSQL DB] ◄────► [Supabase Auth (IILM Email OTP)]
   (buildings, floors, rooms,
    telemetry_readings, alerts)
               │
     ┌─────────┴─────────┐
     ▼                   ▼
[REST / RPC Queries]  [Realtime WebSockets]
     │                   │
     └─────────┬─────────┘
               ▼
[React + Three.js Digital Twin Frontend]
  ├── 3D Campus / Exploded Floors / 3D Classrooms
  ├── Live Alert Toast Popups
  ├── Occupancy vs. Power Analytics
  └── PDF / CSV Audit Report Generator
