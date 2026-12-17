//% color=#5B7BD5 icon="♫" block="Dual Melody"
namespace dualMelody {
    interface NoteEvent {
        frequencies: number[];
        samples: number;
    }

    interface Track {
        id: number;
        events: NoteEvent[];
        volume: number;
        index: number;
        remaining: number;
        frequencies: number[];
        active: boolean;
    }

    let melodyTracks: Track[] = [];
    let bassTracks: Track[] = [];
    let mixerRunning = false;
    let stopRequested = false;
    let tempo = 120;
    const sampleRate = 8000;
    const sampleDelayUs = 125;
    const tau = 6.28318530718;

    function getTrack(list: Track[], id: number): Track {
        for (let i = 0; i < list.length; i++) {
            if (list[i].id == id) return list[i];
        }
        let t: Track = {
            id: id,
            events: [],
            volume: 70,
            index: 0,
            remaining: 0,
            frequencies: [],
            active: false
        };
        list.push(t);
        return t;
    }

    function noteFrequency(token: string): number {
        token = token.trim();
        if (token == "" || token == "R" || token == "r" || token == "-") return 0;

        let names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        let name = token.charAt(0).toUpperCase();
        let accidental = "";
        let pos = 1;
        if (token.charAt(1) == "#" || token.charAt(1) == "b") {
            accidental = token.charAt(1);
            pos = 2;
        }
        let octave = parseInt(token.substr(pos));
        if (isNaN(octave)) octave = 4;
        let key = name + accidental;
        let index = -1;
        for (let i = 0; i < names.length; i++) {
            if (names[i] == key) index = i;
        }
        if (index < 0 && accidental == "b") {
            if (name == "D") index = 1;
            else if (name == "E") index = 3;
            else if (name == "G") index = 6;
            else if (name == "A") index = 8;
            else if (name == "B") index = 10;
        }
        if (index < 0) return 0;
        return 16.3516 * Math.pow(2, octave) * Math.pow(2, index / 12);
    }

    function parseEvents(sequence: string): NoteEvent[] {
        let result: NoteEvent[] = [];
        let tokens = sequence.split(" ");
        for (let i = 0; i < tokens.length; i++) {
            let token = tokens[i].trim();
            if (token == "") continue;
            let slash = token.indexOf("/");
            let noteText = slash >= 0 ? token.substr(0, slash) : token;
            let denominator = slash >= 0 ? parseInt(token.substr(slash + 1)) : 4;
            if (isNaN(denominator) || denominator < 1) denominator = 4;
            let durationMs = 240000 / (tempo * denominator);
            let frequencies: number[] = [];

            // Chords use square brackets, for example [C4+E4+G4]/4.
            if (noteText.charAt(0) == "[" && noteText.charAt(noteText.length - 1) == "]") {
                let chordNotes = noteText.substr(1, noteText.length - 2).split("+");
                for (let n = 0; n < chordNotes.length; n++) {
                    let f = noteFrequency(chordNotes[n]);
                    if (f > 0) frequencies.push(f);
                }
            } else {
                let f = noteFrequency(noteText);
                if (f > 0) frequencies.push(f);
            }
            result.push({
                frequencies: frequencies,
                samples: Math.max(1, Math.idiv(Math.round(durationMs * sampleRate), 1))
            });
        }
        return result;
    }

    function configureTrack(list: Track[], id: number, sequence: string): void {
        let t = getTrack(list, id);
        t.events = parseEvents(sequence);
        t.index = 0;
        t.remaining = 0;
        t.frequencies = [];
        t.active = false;
    }

    /**
     * Set a complete melody. Use spaces between notes and /4, /8, /2 for note lengths.
     * Chords can be written as [C4+E4+G4]/4.
     */
    //% block="set melody track $id to $sequence"
    //% id.min=1 id.max=8 id.defl=1
    //% sequence.defl="C4/4 E4/4 G4/2"
    //% blockId=dual_melody_set_track
    export function setMelody(id: number, sequence: string): void {
        configureTrack(melodyTracks, id, sequence);
    }

    /**
     * Set a bass line. Bass notes are written like C2/2 G1/2 C2/2.
     */
    //% block="set bass track $id to $sequence"
    //% id.min=1 id.max=8 id.defl=1
    //% sequence.defl="C2/2 G1/2 C2/2 G1/2"
    //% blockId=dual_melody_set_bass
    export function setBass(id: number, sequence: string): void {
        configureTrack(bassTracks, id, sequence);
    }

    /**
     * Set the tempo used when parsing melodies and bass lines.
     */
    //% block="set music tempo to $bpm BPM"
    //% bpm.min=40 bpm.max=240 bpm.defl=120
    //% blockId=dual_melody_set_tempo
    export function setTempo(bpm: number): void {
        tempo = Math.max(40, Math.min(240, bpm));
    }

    /**
     * Set melody track volume from 0 to 100.
     */
    //% block="set melody track $id volume to $volume %"
    //% id.min=1 id.max=8 id.defl=1
    //% volume.min=0 volume.max=100 volume.defl=70
    //% blockId=dual_melody_melody_volume
    export function setMelodyVolume(id: number, volume: number): void {
        getTrack(melodyTracks, id).volume = Math.max(0, Math.min(100, volume));
    }

    /**
     * Set bass track volume from 0 to 100.
     */
    //% block="set bass track $id volume to $volume %"
    //% id.min=1 id.max=8 id.defl=1
    //% volume.min=0 volume.max=100 volume.defl=55
    //% blockId=dual_melody_bass_volume
    export function setBassVolume(id: number, volume: number): void {
        getTrack(bassTracks, id).volume = Math.max(0, Math.min(100, volume));
    }

    /**
     * Start all configured melody and bass tracks together in the background.
     */
    //% block="play all melodies and basses together"
    //% blockId=dual_melody_play_all
    export function playAll(): void {
        if (mixerRunning) return;
        for (let i = 0; i < melodyTracks.length; i++) {
            melodyTracks[i].index = 0;
            melodyTracks[i].remaining = 0;
            melodyTracks[i].active = melodyTracks[i].events.length > 0;
        }
        for (let i = 0; i < bassTracks.length; i++) {
            bassTracks[i].index = 0;
            bassTracks[i].remaining = 0;
            bassTracks[i].active = bassTracks[i].events.length > 0;
        }
        stopRequested = false;
        mixerRunning = true;
        control.runInBackground(function () {
            mixLoop();
        });
    }

    /**
     * Stop all melody and bass tracks.
     */
    //% block="stop all melodies and basses"
    //% blockId=dual_melody_stop_all
    export function stopAll(): void {
        stopRequested = true;
        for (let i = 0; i < melodyTracks.length; i++) melodyTracks[i].active = false;
        for (let i = 0; i < bassTracks.length; i++) bassTracks[i].active = false;
        pins.analogWritePin(AnalogPin.P0, 0);
    }

    function advanceTrack(t: Track): boolean {
        if (!t.active) return false;
        if (t.remaining <= 0) {
            if (t.index >= t.events.length) {
                t.active = false;
                t.frequencies = [];
                return false;
            }
            let e = t.events[t.index];
            t.frequencies = e.frequencies;
            t.remaining = e.samples;
            t.index++;
        }
        return true;
    }

    function mixLoop(): void {
        let phases: number[][] = [];
        for (let i = 0; i < melodyTracks.length + bassTracks.length; i++) phases.push([]);
        pins.analogSetPeriod(AnalogPin.P0, 50);

        while (!stopRequested) {
            let anyActive = false;
            for (let i = 0; i < melodyTracks.length; i++) {
                if (advanceTrack(melodyTracks[i])) anyActive = true;
            }
            for (let i = 0; i < bassTracks.length; i++) {
                if (advanceTrack(bassTracks[i])) anyActive = true;
            }
            if (!anyActive) break;

            let phaseIndex = 0;
            let mixed = 0;
            for (let group = 0; group < 2; group++) {
                let list = group == 0 ? melodyTracks : bassTracks;
                for (let i = 0; i < list.length; i++) {
                    let t = list[i];
                    if (t.active && t.frequencies.length > 0) {
                        while (phases[phaseIndex].length < t.frequencies.length) phases[phaseIndex].push(0);
                        for (let n = 0; n < t.frequencies.length; n++) {
                            let f = t.frequencies[n];
                            mixed += Math.sin(phases[phaseIndex][n]) * (t.volume / 100) * 0.12;
                            phases[phaseIndex][n] += tau * f / sampleRate;
                            if (phases[phaseIndex][n] >= tau) phases[phaseIndex][n] -= tau;
                        }
                    }
                    phaseIndex++;
                }
            }

            let duty = Math.round(512 + mixed * 511);
            if (duty < 0) duty = 0;
            if (duty > 1023) duty = 1023;
            pins.analogWritePin(AnalogPin.P0, duty);

            for (let i = 0; i < melodyTracks.length; i++) {
                if (melodyTracks[i].active) melodyTracks[i].remaining--;
            }
            for (let i = 0; i < bassTracks.length; i++) {
                if (bassTracks[i].active) bassTracks[i].remaining--;
            }
            control.waitMicros(sampleDelayUs);
        }

        pins.analogWritePin(AnalogPin.P0, 0);
        mixerRunning = false;
        stopRequested = false;
    }
}
