import { useEffect, useRef, useState } from "react";
import { Button } from "./components/ui/button";
import { Mic, Square, Volume2, X } from "lucide-react";

async function wav(blob: Blob, ctx: AudioContext) {
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  const frames = Math.min(720000, Math.ceil(decoded.duration * 24000));
  const offline = new OfflineAudioContext(1, frames, 24000);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const data = new Uint8Array(44 + frames * 2);
  const view = new DataView(data.buffer);
  const word = (i: number, s: string) =>
    data.set(new TextEncoder().encode(s), i);
  const int = (i: number, n: number) => view.setUint32(i, n, true);
  word(0, "RIFF");
  int(4, data.length - 8);
  word(8, "WAVEfmt ");
  int(16, 16);
  int(20, 65537);
  int(24, 24000);
  int(28, 48000);
  int(32, 1048578);
  word(36, "data");
  int(40, frames * 2);
  samples.forEach((v, i) =>
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true),
  );
  let raw = "";
  for (let i = 0; i < data.length; i += 8192)
    raw += String.fromCharCode(...data.subarray(i, i + 8192));
  return btoa(raw);
}

export function ModelVoice({
  model,
  url,
  send,
  busy,
  reply,
  close,
}: {
  model: string;
  url: string;
  send: (audio: string) => void;
  busy: boolean;
  reply: string;
  close: () => void;
}) {
  const ctx = useRef<AudioContext | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef(0);
  const player = useRef<AudioBufferSourceNode | null>(null);
  const mounted = useRef(true);
  const [phase, setPhase] = useState("");
  const [clip, setClip] = useState("");
  const [error, setError] = useState("");
  function release() {
    clearTimeout(timer.current);
    rec.current?.stream.getTracks().forEach((t) => t.stop());
    rec.current = null;
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      release();
      void ctx.current?.close();
    };
  }, []);
  async function play(value: string) {
    try {
      const c = (ctx.current ??= new AudioContext());
      player.current?.stop();
      await c.resume();
      const node = c.createBufferSource();
      node.buffer = await c.decodeAudioData(
        Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0)).buffer,
      );
      node.connect(c.destination);
      player.current = node;
      node.start();
    } catch {
      setError("Cannot play audio. Try replaying the reply.");
    }
  }
  useEffect(() => {
    if (reply) void play(reply);
  }, [reply]);
  async function record() {
    setError("");
    setPhase("Opening microphone…");
    let stream: MediaStream | undefined;
    try {
      player.current?.stop();
      const c = (ctx.current ??= new AudioContext());
      await c.resume();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      rec.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = async () => {
        release();
        if (!mounted.current) return;
        setPhase("Preparing…");
        try {
          setClip(await wav(new Blob(chunks, { type: r.mimeType }), c));
        } catch {
          setError("Could not decode this recording. Try again.");
        }
        setPhase("");
      };
      r.start();
      setPhase("Recording");
      timer.current = window.setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 30000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      release();
      setError(
        "Microphone unavailable. Check permissions and use HTTPS or localhost.",
      );
      setPhase("");
    }
  }
  return (
    <div className="voiceBox">
      <div className="row">
        <strong>Model voice</strong>
        <span role="status">{phase}</span>
        <Button
          className="ml-auto"
          size="icon"
          aria-label="Exit voice mode"
          onClick={close}
        >
          <X />
        </Button>
      </div>
      <p className="small break-all">
        Send up to 30 seconds of audio to {model} at {url}. No library search or
        backup provider.
      </p>
      <div className="flex gap-2 flex-wrap">
        {phase === "Recording" ? (
          <Button onClick={() => rec.current?.stop()}>
            <Square />
            Finish
          </Button>
        ) : clip ? (
          <>
            <Button onClick={() => play(clip)}>Preview</Button>
            <Button
              onClick={() => {
                player.current?.stop();
                setClip("");
              }}
            >
              Discard
            </Button>
            <Button
              variant="default"
              disabled={busy}
              onClick={() => {
                player.current?.stop();
                send(clip);
                setClip("");
              }}
            >
              Send audio
            </Button>
          </>
        ) : (
          <Button disabled={busy || !!phase} onClick={record}>
            <Mic />
            Record
          </Button>
        )}
        {reply && !phase && !clip && (
          <Button onClick={() => play(reply)}>
            <Volume2 />
            Replay
          </Button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
