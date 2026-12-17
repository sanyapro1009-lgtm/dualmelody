# Dual Melody v0.3 — experimental MakeCode extension

## New blocks
- Set melody track 1 to ...
- Set bass track 1 to ...
- Set music tempo to ... BPM
- Set melody track volume ...
- Set bass track volume ...
- Play all melodies and basses together
- Stop all melodies and basses

Up to 8 melody tracks and 8 bass tracks can be configured.

## Sequence notation
Separate note events with spaces:
`C4/4 E4/4 G4/2`
Durations: `/1` whole, `/2` half, `/4` quarter, `/8` eighth, `/16` sixteenth.
Rests: `R/4`.
Chords: `[C4+E4+G4]/4`.
Bass example: `C2/2 G1/2 C2/2 G1/2`.

Set the tempo before setting the sequences, because event durations are calculated when a sequence is loaded.

## Install
Upload `main.ts`, `pxt.json`, and `README.md` to the root of a GitHub repository.
In MakeCode: Extensions -> paste the repository URL.

## Hardware / implementation limitations
- Experimental code, not compiled or validated against all micro:bit firmware versions.
- Uses P0 PWM as an experimental software audio output. On micro:bit V2 P0 is normally the built-in speaker pin; on V1 use a suitable external speaker.
- This extension is an audio mixer, not a graphical piano-roll editor inside MakeCode. MakeCode extension blocks accept text notation for sequences.
- The software mixer uses an 8 kHz sample loop and may have timing jitter or poor sound quality on the micro:bit runtime. It is not guaranteed to produce clean polyphony on hardware.
- Do not use P0 for another device while playing.
