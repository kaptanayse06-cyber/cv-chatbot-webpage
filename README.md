# CV Webpage with Gemini AI Chatbot

A personal CV/portfolio webpage with an integrated Google Gemini-powered chatbot assistant, light/dark mode toggle, and print-ready PDF CV export.

## Features

- **Single-file CV customization**: Edit `data/cv.json` to update both the webpage and the AI chatbot's knowledge base.
- **Floating CV Assistant Chatbot**: Powered by Google Gemini (`GOOGLE_STUDIO_API`) via a secure Node.js/Express backend (`/api/chat`) so your API key is never exposed in the browser.
- **Light & Dark Theme**: Toggleable theme with `localStorage` persistence.
- **Print / PDF CV Export**: Dedicated `@media print` styling hides the chat widget and navigation bar for clean PDF saving (`PDF CV` button).
- **Render-ready**: Includes `render.yaml` Blueprint and `.gitignore` (with `.env/` excluded).

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Ensure your API key is present in `.env/APIKEYS.txt` or `.env` as `GOOGLE_STUDIO_API=...` (or `GEMINI_API_KEY=...`).
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000` in your browser.

## Deploying to Render

1. Push this repository to GitHub (make sure `.env/` stays ignored by `.gitignore`).
2. In Render, create a **New Blueprint** (using `render.yaml`) or a **New Web Service** connected to your repo:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Add the environment variable `GOOGLE_STUDIO_API` in the Render dashboard with your Google AI Studio API key.
