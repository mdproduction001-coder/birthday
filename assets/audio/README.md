# Birthday music

The birthday screen currently plays `happy-birthday-trimmed.mp3`, which starts four seconds into the original `happy-birthday-song.mp3`. To replace it, place another audio file in this folder and update `AUDIO_FILE_URL` near the top of `script.js`, for example:

```js
const AUDIO_FILE_URL = 'assets/audio/your-song.mp3';
```

Playback starts after the visitor blows out the candles, with a volume fade-in. The music button pauses and resumes it. If the file cannot be played, the built-in melody is used as a fallback.
