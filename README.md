# CampusTwin EnergyMind
live link : https://digital-twin-gold-eight.vercel.app/

**Digital Twin of a University Campus for Occupancy-Aware Energy & Indoor Environmental Monitoring**

> **Live Demo Access (Recruiter & Guest Preview)**  
> No OTP or signup required. Use the **Auto-fill** button on the login screen or enter the credentials below:
> - **Demo Email:** `demo@campustwin.io`
> - **Password:** `DemoCampus@2026`
>
> *Note: The demo sandbox runs in **Protected Preview Mode** with full access to the 3D Campus Twin, live telemetry, alerts, analytics, and reports, while user account creation/modification is locked to preserve data integrity.*

---

## Overview

**CampusTwin EnergyMind** is a real-time, occupancy-aware smart campus digital twin platform originally piloted for **IILM University, Greater Noida** (covering **SVH**, **Engineering Block**, and **Law Block**). It bridges live IoT/room occupancy telemetry with energy consumption, indoor environmental quality (temperature, CO₂, lighting/HVAC loads), automated anomaly alerts, and actionable sustainability recommendations.

---

## Key Features

- **Interactive 3D Campus & Building Digital Twin (`BuildingView`)**
  - Explore campus buildings, floors, and individual rooms in real time.
  - Inspect room-level occupancy counts, active equipment loads, indoor temperature, and energy intensity.
- **Executive Energy Dashboard (`EnergyMindDashboard`)**
  - Live campus-wide kW demand, daily energy consumption (kWh), occupancy utilization, carbon footprint metrics, and building-wise comparisons.
- **Real-Time Anomaly & Threshold Alerts (`AlertsView` + Live Toasts)**
  - Instant detection of unoccupied HVAC/lighting wastage, peak load spikes, and environmental threshold breaches with real-time toast notifications and one-click 3D room inspection.
- **AI-Driven Sustainability Recommendations (`RecommendationsView`)**
  - Prioritized energy-saving actions with estimated kWh, cost (₹), and CO₂ reduction impact.
- **Deep Energy & Occupancy Analytics (`AnalyticsView`)**
  - Time-series trends, peak-hour load profiling, and occupancy-vs-energy correlation across campus blocks.
- **Audit-Ready Sustainability Reports (`ReportsView`)**
  - Exportable energy, occupancy, and compliance summaries for campus administrators and energy auditors.
- **Role-Based Access Control (`UsersView` & `SettingsView`)**
  - Granular permissions across four roles (**Facility Administrator**, **Energy Manager**, **Operations Staff**, and **Read-only User**) with building-level scope isolation (`All`, `SVH`, `ENG`, `LAW`).

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Lucide Icons
- **3D Visualization:** Three.js / React Three Fiber
- **Backend & Realtime Database:** Supabase (PostgreSQL, Realtime Subscriptions, Row-Level Security, RPC Functions)
- **Authentication:** Supabase Auth (Password-based Demo Sandbox & Role-Mapped Profiles)

---

## Getting Started (Local Development)

### 1. Clone the Repository
```bash
git clone [https://github.com/](https://github.com/)<your-username>/<your-repo-name>.git
cd <your-repo-name>
