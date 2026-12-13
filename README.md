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

## Text to speech
- "Speech" tracks turn typed text into a voice with Kokoro-82M (kokoro-js 1.2.1, q8, WASM) running in a Web Worker
  on the device. First use downloads the model (~90 MB) from Hugging Face; the browser caches it after that.
- Text is split by line and sentence; parts are joined with a short gap. Output is 24 kHz mono, stored like any
  audio take (offset = start bar). Track keeps {text, voice, speed, bar} so it can be spoken again.
- A paid cloud voice (e.g. ElevenLabs, OpenAI) would sound richer but needs an API key and costs money.

## Testing
test/harness.js runs the page in jsdom with a fake Web Audio + fake mic (needs jsdom, fake-indexeddb).
It checks drum grid edits, MIDI recording, audio alignment (simulated 50 ms delay), calibration,
loop playback scheduling, export/import merge and IndexedDB saving. No real browser was available.

## Not done yet
- Hosting (needs a public GitHub repo + Pages, or another HTTPS host). Mic does not work inside a claude.ai artifact.
- Text to speech has not been run on a real device (model host unreachable from the build machine).
- Online sharing (would need a backend such as Supabase/Firebase and accounts). Live jamming is out of scope.
- Undo, tempo change stretching audio, Bluetooth headphone latency (calibrate with the speaker; AirPods add a lot).
