# MediQueue

Full-stack hospital OPD queue management and token booking app built with **React Native (Expo)**, **FastAPI**, and **PostgreSQL**.

## Features
- **Hospital Search & Filters:** Search by area, toggle Govt/Private hospitals, and filter by specialty (Eye, Skin, Bone, etc.).
- **Hospital Details & Maps:** View live GPS distance/ETA, `HospitalMapCard`, route actions, and doctor availability.
- **OPD Token Booking:** Book tokens directly against the FastAPI backend and view active/cancelled tokens with a QR slip (`TokenQrSlip`).
- **Admin Queue Controls:** RBAC-protected queue advancement (`OPD2027`) with cross-platform alerts and inline sync feedback.
- **Theme Support:** Light, Dark, and System appearance modes saved locally.

## Tech Stack
- **Frontend:** React Native, Expo Router, TypeScript
- **Backend:** Python, FastAPI, Uvicorn
- **Database:** PostgreSQL

## Getting Started

### 1. Run the FastAPI Backend
```powershell
Set-Location C:\Users\vinay\OneDrive\Desktop\PROJECTS\mediquest\MediQueue
uvicorn main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
