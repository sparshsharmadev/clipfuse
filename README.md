# Clipfuse

Clipfuse turns a creative brief into an MP4. Choose a short render with three, four, or six scenes, or select a 2:30 or 3:00 runtime. Gemini plans the scenes, Wan2GP generates the clips, FFmpeg formats them for the chosen aspect ratio, and Remotion assembles the final video.

## Self-host Clipfuse

The operator supplies the provider credentials and video endpoint for their installation. Clipfuse stores the keys in the server environment and sends generation requests directly to those providers.

From the repository root, install dependencies and start the app.

```sh
npm ci
npm run dev
```

Open [Clipfuse](http://localhost:5173), then enter Studio to write a brief and choose a frame, scene count, and transition. Library keeps a searchable history in your browser and streams finished MP4s from the server. The homepage, sample, and example briefs work without provider credentials.

To generate videos, open **Settings** and add your Gemini API key, Wan2GP URL, and Wan2GP key if your endpoint requires one. Keys are kept in server memory for the current browser for up to 24 hours or until the server restarts. Studio will use your saved settings for new renders.

For persistent defaults, copy `.env.example` to `.env` in the repository root and set `GEMINI_API_KEY`, `WAN2GP_API_URL`, and `WAN2GP_API_KEY` when needed. Restart the server after editing the file. Hosted installs take the Wan2GP URL from the server environment and let each browser override its keys.

- Set `GEMINI_MODEL` or `WAN2GP_MODEL` to use another model supported by your provider.
- Set `WAN2GP_CONCURRENCY` to match your endpoint’s capacity. The default generates one scene at a time per render.
- Run `node test-api.js` to check whether Wan2GP is reachable without starting a render.

To serve the built Studio and API together, run `npm run build` followed by `npm start` and open [Clipfuse](http://127.0.0.1:3001). The server binds to loopback by default. If you deploy it for remote access, put it behind authentication before exposing a server configured with your keys.

## Render behavior

Each generated shot shares a short continuity description for the subject, setting, and palette. The compositor trims long clips and holds the last frame of short clips to keep cuts on time. With **Keep clip audio** enabled, the export keeps audio where the provider supplies it and crossfades it across dissolves. Turn it off to export a silent MP4.

The 2:30 preset requests 19 clips with hard cuts or 20 with dissolves. The 3:00 preset requests 23 or 24 clips, respectively. Clipfuse trims the final shot to the selected runtime and displays the clip request count before generation.

Provider submissions are made once per scene. A retry of a completed clip download uses the existing provider job ID.

The compositor uses Remotion under [Remotion’s own license terms](https://www.remotion.dev/docs/terms).
