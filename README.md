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

## Testing
test/harness.js runs the page in jsdom with a fake Web Audio + fake mic (needs jsdom, fake-indexeddb).
It checks drum grid edits, MIDI recording, audio alignment (simulated 50 ms delay), calibration,
loop playback scheduling, export/import merge and IndexedDB saving. No real browser was available.

## Not done yet
- Hosting (needs a public GitHub repo + Pages, or another HTTPS host). Mic does not work inside a claude.ai artifact.
- Online sharing (would need a backend such as Supabase/Firebase and accounts). Live jamming is out of scope.
- Undo, tempo change stretching audio, Bluetooth headphone latency (calibrate with the speaker; AirPods add a lot).
