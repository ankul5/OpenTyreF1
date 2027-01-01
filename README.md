<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.svg">
    <img alt="OpenTyreF1: F1 telemetry, race replay and pit-strategy simulation on a phone" src="docs/images/banner-light.svg" width="100%">
  </picture>
</p>

<p align="center">
  Most F1 apps show you results. This one lets you ask <b>"what if they had pitted five laps earlier?"</b> and answers with a model trained on 40,012 real race laps.
</p>

<p align="center">
  <a href="opentyref1"><img alt="app: Expo 57" src="https://img.shields.io/badge/app-Expo%2057-e10600?style=flat-square&labelColor=15171a&logo=expo&logoColor=white"></a>
  <a href="backend"><img alt="backend: FastAPI" src="https://img.shields.io/badge/backend-FastAPI-e10600?style=flat-square&labelColor=15171a&logo=fastapi&logoColor=white"></a>
  <a href="#the-tyre-model"><img alt="model: XGBoost" src="https://img.shields.io/badge/model-XGBoost-e10600?style=flat-square&labelColor=15171a"></a>
  <img alt="platform: Android | iOS" src="https://img.shields.io/badge/platform-Android%20%7C%20iOS-e10600?style=flat-square&labelColor=15171a&logo=react&logoColor=white">
  <a href="LICENSE"><img alt="license: MIT" src="https://img.shields.io/badge/license-MIT-e10600?style=flat-square&labelColor=15171a"></a>
</p>

<p align="center">
  <a href="#features"><b>Features</b></a> &nbsp;·&nbsp;
  <a href="#screenshots"><b>Screenshots</b></a> &nbsp;·&nbsp;
  <a href="#the-tyre-model"><b>Tyre model</b></a> &nbsp;·&nbsp;
  <a href="#how-it-works"><b>How it works</b></a> &nbsp;·&nbsp;
  <a href="#quick-start"><b>Setup</b></a>
</p>

<p align="center">
  <img src="docs/images/01-live-drivers.jpeg" width="30%" alt="Timing tower of the latest session">
  <img src="docs/images/10-strategy-stint-planner.jpeg" width="30%" alt="Pit strategy planner">
  <img src="docs/images/08-race-telemetry-compare.jpeg" width="30%" alt="Telemetry of two drivers compared">
</p>

## Features

| Feature | What you can do |
|---|---|
| **Strategy simulator** | Plan your own stints, run them against a driver's real race and see where the time goes |
| **Telemetry** | Speed, throttle, brake and DRS for any two drivers |
| **Race replay** | Positions lap by lap |
| **Race analysis** | Tyre wear for each stint, teammate gaps and race pace |
| **Latest session** | Timing tower, podium, fastest lap and weather |
| **Circuits and drivers** | Track maps drawn from real telemetry, lap records and career stats |
| **Assistant** | Answers built from the database and the simulator, never made up |

## Screenshots

| Track conditions | Race pace | Tyre wear |
|:-:|:-:|:-:|
| <img src="docs/images/02-live-track-conditions.jpeg" width="240" alt="Track map and conditions"> | <img src="docs/images/07-race-pace.jpeg" width="240" alt="Race pace chart"> | <img src="docs/images/09-race-analysis-degradation.jpeg" width="240" alt="Tyre degradation analysis"> |

<details>
<summary><b>More screens</b></summary>
<br>

| Simulation result | Assistant | Drivers |
|:-:|:-:|:-:|
| <img src="docs/images/11-strategy-simulation-result.jpeg" width="240" alt="Strategy simulation result"> | <img src="docs/images/12-assistant.jpeg" width="240" alt="Assistant chat"> | <img src="docs/images/04-drivers-list.jpeg" width="240" alt="Drivers list"> |

| Races | Team filter | Past winners |
|:-:|:-:|:-:|
| <img src="docs/images/06-races-list.jpeg" width="240" alt="Races list"> | <img src="docs/images/05-drivers-list-team-filter.jpeg" width="240" alt="Drivers filtered by team"> | <img src="docs/images/03-live-track-winners-upcoming.jpeg" width="240" alt="Recent winners and upcoming races"> |

</details>

## The tyre model

An XGBoost model predicts lap time from the tyre compound, circuit, driver, tyre age, lap number and track temperature.

| Model | Average error (MAE) | RMSE | R² |
|---|---:|---:|---:|
| **XGBoost, used in the app** | **0.893 s** | **1.205 s** | **0.978** |
| Median lap of the race | 1.163 s | 1.494 s | 0.965 |
| Median of driver and circuit | 4.096 s | 5.420 s | 0.545 |

It beats the best simple guess by 0.27 seconds a lap. Three choices keep that number honest:

- **Whole races are held out for testing**, so the model is never scored on a race it has seen.
- **Pit stops and safety-car laps are removed** by one filter that the whole app shares.
- **Sprint races are left out**, because the cars carry much less fuel.

All the numbers are in [`metrics.json`](backend/app/ml/artifacts/metrics.json).

## How it works

```mermaid
flowchart LR
  J["Jolpica and OpenF1<br/>public F1 data"] --> I["Import scripts"]
  I --> D[("SQLite<br/>included in the repo")]
  D --> T["Tyre model"]
  D --> B["FastAPI backend"]
  T --> B
  O["OpenF1<br/>car data on demand"] --> B
  B <--> A["Mobile app"]
```

The database comes with the repo, so the backend works right after you clone it. It holds **237,308 rows** in 15 tables: 492 races from 2002 to 2026, and 167,086 laps. [DATASETS.md](DATASETS.md) lists every source and its license.

## Quick start

**Backend**

```bash
git clone https://github.com/ankul5/OpenTyreF1.git
cd OpenTyreF1/backend
python -m venv venv
venv\Scripts\activate        # macOS and Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The API docs open at <http://localhost:8000/docs>.

**App**

```bash
cd opentyref1
npm install
npx expo start
```

The app uses the address in `opentyref1/.env`. To use your own backend, comment out that line, and the app will find your computer on the same Wi-Fi.

<details>
<summary><b>Run the backend with Docker</b></summary>

```bash
docker build -t opentyref1-api backend
docker run -p 8000:8000 opentyref1-api
```

The health check is `/api/health`, and the container reads `PORT`.

</details>

<details>
<summary><b>Build the app</b></summary>

```bash
cd opentyref1
npx eas-cli build --platform android --profile preview   # installable APK
```

</details>

<details>
<summary><b>Rebuild the data and the model</b></summary>

```bash
cd backend
python -m app.ingestion.fetch_jolpica   # results since 2002
python -m app.ingestion.fetch_openf1    # laps since 2023
python -m app.ml.train_tyre_model
python ../scripts/export_datasets.py    # refresh data/csv
```

</details>

## Project structure

| Folder | Contents |
|---|---|
| [`opentyref1/`](opentyref1) | Mobile app: Expo Router and TypeScript |
| [`backend/`](backend) | API, simulator, tyre model and database |
| [`data/csv/`](data/csv) | An earlier export of the tables as CSV files |
| [`newinfo/`](newinfo) | Guides to the workflow and algorithms |

## Credits

Data from [Jolpica-F1](https://api.jolpi.ca/ergast/f1), [OpenF1](https://openf1.org) and [FastF1](https://github.com/theOehrly/Fast-F1).

This is an unofficial project with no connection to Formula 1, the FIA or any team. F1, FORMULA ONE and related marks are trademarks of Formula One Licensing B.V.

Released under the [MIT License](LICENSE).
