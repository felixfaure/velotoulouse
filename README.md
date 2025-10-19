# vélôToulouse – Minimal Toulouse Bike Stations Map

A minimalist web app that shows Toulouse bike-sharing stations (JCDecaux) on a map with real-time availability. It focuses on clarity and speed: colored markers, quick filters/sorts, and a simple side panel.

## Live

-   App: https://velotoulouse-dff31.web.app/

## Features

-   Leaflet map with markers
    -   Grey = empty, Red = full, Green = neither empty nor full
    -   Only stations with status OPEN are shown
-   Popups with clear info
    -   Bikes: X/Y
    -   Parkings: Z/Y
-   Side panel (toggleable)
    -   Filters: All, Empty, Full
    -   Sorting: Alphabetical, Occupancy ↑/↓ (percentage of bikes)
    -   Click a station in the list to center the map
-   Refresh
    -   Manual refresh button (top-right)
    -   Auto-refresh every 60s
-   Geolocation
    -   Shows your position and recenters on it
-   Ready for Firebase Hosting (SPA rewrites)

Tech stack: React + Vite, Leaflet + React-Leaflet.

## Live data

The app fetches data from JCDecaux’s API. Configure the endpoint via an environment variable (see below). In development, if the configured URL fails, the app falls back to `public/stations.sample.json`.

## Getting started (local)

### Prerequisites

-   Node.js 18+ and npm
-   A JCDecaux API key (https://developer.jcdecaux.com/)

### 1) Clone and install

```powershell
# Clone your fork
git clone <your-fork-url>.git
cd velotoulouse

# Install dependencies
npm install
```

### 2) Configure environment

Copy the example file and set your API URL.

```powershell
Copy-Item .env.example .env.local
```

Edit `.env.local` (PowerShell or your editor) and set:

```
VITE_STATIONS_URL=https://api.jcdecaux.com/vls/v1/stations?contract=Toulouse&apiKey=YOUR_API_KEY
```

### 3) Run the app

```powershell
npm run dev
```

Open the URL shown by Vite (usually http://localhost:5173/).

### Build, preview, lint

```powershell
npm run build
npm run preview
npm run lint
```

## Configuration

-   Environment variable (Vite):
    -   `VITE_STATIONS_URL`: Full JCDecaux endpoint with your API key.
-   Data expectations (JCDecaux v1): objects with `status`, `name`, `address`, `position.lat/lng`, `available_bikes`, `available_bike_stands`, `bike_stands`, `last_update`, etc.
-   CORS: If the API blocks CORS from localhost, you may need a proxy. In many setups the direct call works.

## Firebase Hosting (optional)

This project includes a `firebase.json` configured for a Vite SPA build (`dist`) with rewrites to `/index.html`.

Deploy steps (summary):

```powershell
# One-time: install CLI and login
npm i -g firebase-tools
firebase login

# Select your project (creates/updates .firebaserc)
firebase use --add

# Build and deploy
npm run build
firebase deploy --only hosting
```

## Notes

-   Marker icons currently reference well-known public URLs. For maximum reliability, you can copy the colored icons to `public/` and update the icon URLs accordingly.
-   The app displays only stations with status OPEN.
-   The UI is optimized for fast scanning on mobile and desktop.

## License (MIT)

Copyright (c) 2025

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
