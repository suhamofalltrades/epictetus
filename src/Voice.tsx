import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, X } from "lucide-react";
import { Button } from "./components/ui/button";

export function Voice({
  busy,
  reply,
  append,
  close,
}: {
  busy: boolean;
  reply: string;
  append: (text: string) => void;
  close: () => void;
}) {
  const Speech =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;
  const local = Speech && "processLocally" in Speech.prototype;
  const [allow, setAllow] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<any>(null);
  const wasBusy = useRef(busy);
  const synth = window.speechSynthesis;
  function stop() {
    const rec = active.current;
    active.current = null;
    rec?.abort();
    setListening(false);
    synth?.cancel();
    setSpeaking(false);
  }
  function read() {
    stop();
    const voice = synth
      ?.getVoices()
      .find(
        (v) =>
          v.localService && v.lang.startsWith(navigator.language.split("-")[0]),
      );
    if (!voice) {
      setError(
        "No local voice available. Install a system voice for your browser language.",
      );
      return;
    }
    setError("");
    const speech = new SpeechSynthesisUtterance(
      reply.replace(/\[\d+\]/g, "").replace(/[*#`]/g, ""),
    );
    speech.voice = voice;
    speech.onend = () => setSpeaking(false);
    speech.onerror = (e) => {
      setSpeaking(false);
      if (!["interrupted", "canceled"].includes(e.error))
        setError("Could not play the reply. Try Read aloud.");
    };
    setSpeaking(true);
    synth.speak(speech);
  }
  useEffect(() => {
    synth?.getVoices();
    return stop;
  }, []);
  useEffect(() => {
    if (busy) stop();
    else if (wasBusy.current && reply && !reply.endsWith("*Stopped*")) read();
    wasBusy.current = busy;
  }, [busy]);
  function start() {
    stop();
    setError("");
    try {
      const rec = new Speech();
      active.current = rec;
      rec.lang = navigator.language;
      if (local) rec.processLocally = !allow;
      rec.onresult = (e: any) => {
        if (active.current === rec) append(e.results[0][0].transcript);
      };
      rec.onerror = (e: any) => {
        if (active.current === rec)
          setError(
            "Speech input unavailable (" +
              e.error +
              "). Check microphone permissions and language packs or use keyboard dictation.",
          );
      };
      rec.onend = () => {
        if (active.current === rec) {
          active.current = null;
          setListening(false);
        }
      };
      rec.start();
      setListening(true);
    } catch {
      setError(
        "Speech recognition could not start. Check your browser permissions.",
      );
      stop();
    }
  }
  return (
    <div className="voiceBox">
      <div className="row">
        <strong>Voice mode</strong>
        <span role="status" className="small muted">
          {listening
            ? "Listening…"
            : speaking
              ? "Reading aloud…"
              : busy
                ? "Waiting for reply…"
                : ""}
        </span>
        <Button
          className="ml-auto"
          size="icon"
          aria-label="Exit voice mode"
          onClick={close}
        >
          <X />
        </Button>
      </div>
      <p className="small">
        Review your transcript before sending. Replies play aloud using a local
        system voice.
      </p>
      {Speech ? (
        <label className="small">
          <input
            type="checkbox"
            disabled={listening}
            checked={allow}
            onChange={(e) => setAllow(e.target.checked)}
          />{" "}
          Allow browser speech services that may send audio off device
          {local ? "" : " (required here)"}
        </label>
      ) : (
        <p className="small">
          This browser lacks speech recognition. Use keyboard dictation in the
          message field.
        </p>
      )}
      <div className="row">
        {listening || speaking ? (
          <Button onClick={stop}>
            <Square />
            Stop
          </Button>
        ) : (
          <>
            {Speech && (
              <Button
                variant="outline"
                disabled={busy || (!local && !allow)}
                onClick={start}
              >
                <Mic />
                Dictate
              </Button>
            )}
            {reply && !busy && (
              <Button onClick={read}>
                <Volume2 />
                Read aloud
              </Button>
            )}
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="small">
          {error}
        </p>
      )}
    </div>
  );
}
