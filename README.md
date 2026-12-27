# CampusTwin / EnergyMind

A multi-tenant smart campus digital twin and energy monitoring dashboard. Track real-time KPIs across buildings, floors, and rooms—including estimated energy usage, power load, occupancy, temperature, alerts, and actionable recommendations.

## Features

- **Multi-Tenant Architecture:** Strict organization-level data isolation scoped by `organization_id` across all campus resources.
- **Role-Based Access & Invitations:** Admins can invite new campus users (Operations Staff, Lab Coordinators, Faculty, etc.) via email invite links that automatically inherit the inviter's `organization_id`.
- **Live Campus Overview:** Building-wise telemetry breakdown showing estimated energy (kWh), average power load (kW), occupancy, active alerts, average temperature, and reporting coverage.
- **Alerts & Recommendations:** Real-time anomaly detection (e.g., idle power waste) and energy-saving recommendations scoped per campus.
- **Dynamic Organization Branding:** Displays the authenticated user's organization/campus name dynamically from the database (with `"YOUR CAMPUS"` as a fallback).

## Tech Stack

- **Frontend:** React (Vite)
- **Backend & Auth:** Supabase (PostgreSQL, Auth, Row-Level Security)
- **Deployment:** Vercel

## Architecture

### 1. Multi-Tenant Data Model & RLS
All core tables are scoped by `organization_id`:
- `organizations` – Campus/organization metadata.
- `user_profiles` – User metadata (`full_name`, `email`, `post`, `designation`, `assigned_building`, `status`, `last_login_at`, `organization_id`).
- `buildings`, `floors`, `rooms` – Physical campus hierarchy.
- `alerts`, `recommendations` – Operational anomalies and suggestions.

**Row-Level Security (RLS):**
- Uses the helper function `public.campustwin_current_user_organization_id()` to resolve the current authenticated user's `organization_id` from `public.user_profiles`.
- Authenticated org members (including non-admin staff) have `SELECT` access strictly limited to rows matching their `organization_id` on `organizations`, `buildings`, `floors`, `rooms`, `alerts`, and `recommendations`.

### 2. User Invitation & Auth Sync Flow
1. **Admin Invite:** From `UsersView.jsx`, an admin invites a user (single or bulk). The currently logged-in admin's `organization_id` is passed in the invite metadata.
2. **Automatic Profile Sync:** The PostgreSQL trigger function `public.handle_auth_user_sync()` on `auth.users` automatically inserts/updates the row in `public.user_profiles`, propagating `organization_id` from `raw_user_meta_data->>'organization_id'`.
3. **Password Setup:** Invited users click the email link to land on `/set-password` and set their password before being routed to the main dashboard.

## Telemetry: Simulated vs. Production

- **Current (Development/Demo):** Telemetry readings (energy, power load, occupancy, temperature) and alerts are simulated to populate the dashboard.
- **Production IoT Integration:**
  1. **Data Sources:** Existing BMS/HVAC systems (via BACnet/Modbus/SNMP), Wi-Fi controller APIs (for access-point occupancy counts), or LoRaWAN/Zigbee room sensors and smart energy meters.
  2. **Edge Gateway:** Aggregates and batches sensor readings every 1–5 minutes and sends JSON payloads over HTTPS (or via MQTT).
  3. **Ingestion API:** A Supabase Edge Function validates a campus-specific API key/device token mapped to `organization_id`, then inserts readings into telemetry tables and evaluates alert thresholds.
  4. **Dashboard:** Fetches live, org-scoped metrics directly from Supabase.

## Getting Started

### Prerequisites
- Node.js (v18+)
- A Supabase project

### Local Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone <https://github.com/PurnimaGiri/Digital_Twin>
   cd <Digital_Twin>
   npm install
