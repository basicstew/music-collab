# Layer (working name)

Browser music app: record in turns, built-in instruments, share a song file.
Single file: index.html (no build step, no server needed beyond static hosting over HTTPS).

## How timing works
- Recording is "in turns": each person records on their own device against the existing tracks.
- Mic audio is captured raw through an AudioWorklet that stamps the context frame of the first sample.
- The take is shifted by the round-trip delay (speaker -> mic), measured in Settings > Measure delay
  (8 clicks, median onset), or estimated from outputLatency + baseLatency + mic latency.
- Keys/drum notes from the on-screen keys, computer keyboard or Web MIDI are shifted by output latency.
- A per-track "Fine tune timing" slider (+-120 ms) is there for manual fixes.

## Song model
song {id,title,bpm,bars,bpb,tracks[]}; track {id,type:audio|inst|drums,name,author,vol,mute,updated,
inst?, notes?[{t beats,d beats,n midi,v}], audio?{rate,offset seconds,pcm Float32}, nudge ms}.
Saved in IndexedDB. Share = .layer.json file (audio as 16-bit PCM base64). Opening a file with the same
song id merges new/changed tracks by track id and `updated` time.

## Text to speech (tts/)
- A separate page, tts/index.html, linked from the Layer header. Type text, pick a voice and speed, listen, save a WAV.
- Uses Kokoro-82M (kokoro-js 1.2.1, q8, WASM) in a Web Worker on the device. First use downloads the model (~90 MB)
  from Hugging Face; the browser caches it after that. Output is 24 kHz mono, parts joined with a short gap.
- "Narrator (upbeat)" is a preset: af_bella at 1.06x speed, then played back 1.06x faster to lift the pitch about one semitone.
- "Old man (slow)": am_fenrir at 0.8x, split at commas with 0.65 s pauses, then resampled at 0.9x (lower pitch, slower) with a 1.2% 5 Hz wobble.
- "Country drawl" is a character preset, not a real Southern voice: the US male voice (am_michael) at 0.9x speed,
  with the phonemes rewritten before speaking (long i "aɪ" becomes "aː", unstressed -ing becomes -in, "ɛ" before
  n/m becomes "ɪ" so pen sounds like pin) and "you all" read as "y'all".
- Old songs that still have Speech tracks load and play as plain audio tracks.
- A paid cloud voice (e.g. ElevenLabs) would sound richer and has real regional accents, but needs an API key and costs money.

## Testing
test/harness.js runs the Layer page in jsdom with a fake Web Audio + fake mic (needs jsdom, fake-indexeddb).
It checks drum grid edits, MIDI recording, audio alignment (simulated 50 ms delay), calibration,
loop playback scheduling, export/import merge and IndexedDB saving. No real browser was available.
test/tts-harness.js checks the text to speech page with a fake voice worker.

## Not done yet
- Text to speech (and the country voice) has not been run on a real device (model host unreachable from the build machine).
- Online sharing (would need a backend such as Supabase/Firebase and accounts). Live jamming is out of scope.
- Undo, tempo change stretching audio, Bluetooth headphone latency (calibrate with the speaker; AirPods add a lot).
