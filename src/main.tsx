import { ModelVoice } from "./ModelVoice";
import { Slider } from "./Slider";
import { AnimatePresence } from "motion/react";
import { readFile, type Attachment } from "./files";
import { Voice } from "./Voice";
import { AudioLines, Brain } from "lucide-react";
import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  hosted,
  unlock,
  lock,
  subscribe,
  request,
  exportTheme,
  type ServerConfig,
} from "./transport";
import { open } from "@tauri-apps/plugin-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, MotionConfig } from "motion/react";
import {
  Copy,
  LockKeyhole,
  Server,
  RotateCcw,
  ArrowUp,
  ArrowRight,
  Check,
  ChevronDown,
  Command,
  FileText,
  FolderPlus,
  FolderOpen,
  Landmark,
  LoaderCircle,
  PanelLeft,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Square,
  Trash2,
  X,
  BookOpen,
  MessageSquare,
  Search,
  Layers3,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import { Button } from "./components/ui/button";
import type { Source } from "./Answer";
import { themes, paint, parsePalette } from "./theme";
import "./style.css";
const Answer = lazy(() => import("./Answer"));
const shortcut = navigator.platform.includes("Mac") ? "⌘" : "Ctrl";
const defaults = {
  provider: "Ollama",
  url: "http://127.0.0.1:11434",
  model: "",
  useKey: false,
  budget: 6000,
  limit: 5,
};
type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  endpoint?: string;
  note?: string;
};
type Chat = { id: string; messages: Message[] };
type Status = {
  count?: number;
  errors?: string[];
  n?: number;
  total?: number;
  name?: string;
};
function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}
function remote(url: string) {
  try {
    return !["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return true;
  }
}
function Icon({
  title,
  children,
  action,
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      size="icon"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={action}
    >
      {children}
    </Button>
  );
}
function Logo() {
  return (
    <span className="logo">
      <Landmark size={18} strokeWidth={1.8} />
    </span>
  );
}
function Hosted() {
  const [server, setServer] = useState<ServerConfig>();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  if (server) return <App server={server} />;
  return (
    <div className="gate intro">
      <form
        className="gateForm stack"
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem(
            "token",
          ) as HTMLInputElement;
          setConnecting(true);
          setError("");
          unlock(input.value, setServer, (reason) => {
            setServer(undefined);
            setConnecting(false);
            setError(reason);
          });
          input.value = "";
        }}
      >
        <div className="row brand">
          <Logo />
          Epictetus
        </div>
        <h1>Open your library</h1>
        <p>
          Enter the access token from your Epictetus server. Chats and source
          previews are saved in this browser.
        </p>
        <label>
          Access token
          <input
            type="password"
            name="token"
            required
            autoFocus
            autoComplete="current-password"
          />
        </label>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <Button variant="default" disabled={connecting}>
          {connecting ? "Connecting…" : "Unlock library"}
          <ArrowRight />
        </Button>
        <details>
          <summary>Where is my token?</summary>
          <p>Run this command in your Compose project on the server.</p>
          <pre>docker compose exec epictetus cat /data/access-token</pre>
        </details>
      </form>
    </div>
  );
}
function App({ server }: { server?: ServerConfig }) {
  const [config, setConfig] = useState(() => {
    const saved = load("provider", defaults);
    if (!server) return saved;
    return {
      ...defaults,
      ...server,
      model:
        server.url === saved.url ? saved.model || server.model : server.model,
      limit: saved.limit,
      budget: saved.budget,
    };
  });
  const [files, setFiles] = useState<Attachment[]>([]);
  const [reading, setReading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState("auto");
  const [voiceModels, setVoiceModels] = useState<{
    url: string;
    ids: string[];
  }>({ url: "", ids: [] });
  const [audio, setAudio] = useState("");
  const supportsVoice = (model: string) =>
    config.provider !== "Ollama" &&
    ((voiceModels.url === config.url && voiceModels.ids.includes(model)) ||
      /^(gpt-audio|gpt-4o(-mini)?-audio)(-|$)/i.test(
        model.split("/").pop() || "",
      ));
  const [voice, setVoice] = useState(false);
  const levels = ["Auto", "Low", "Medium", "High"];
  const [level, setLevel] = useState(0);
  const [thinking, setThinking] = useState(false);
  useEffect(() => {
    localStorage.removeItem("compact");
  }, []);
  const [profiles, setProfiles] = useState(() =>
    load<(typeof defaults)[]>("profiles", []),
  );
  const backups = server
    ? server.backup
      ? [server.backup]
      : []
    : profiles.filter((p) => p.url !== config.url);
  const routed = useRef(false);
  const [backupUrl, setBackupUrl] = useState("");
  const fallback = backups.find((p) => p.url === backupUrl);
  const [deleting, setDeleting] = useState("");
  const [copied, setCopied] = useState("");
  const autoScroll = useRef(true);
  const stopped = useRef(false);
  const [draft, setDraft] = useState(config),
    [key, setKey] = useState(""),
    [forget, setForget] = useState(false);
  const [roots, setRoots] = useState<string[]>(() =>
    hosted ? ["/documents"] : load("roots", []),
  );
  const [modelUrl, setModelUrl] = useState("");
  const [models, setModels] = useState<string[]>([]),
    [online, setOnline] = useState(false);
  const [status, setStatus] = useState<Status>({}),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState("");
  const [chats, setChats] = useState<Chat[]>(() => load("chats", [])),
    [id, setId] = useState("");
  const [q, setQ] = useState(""),
    [error, setError] = useState(""),
    [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState(window.innerWidth < 820);
  const [panel, setPanel] = useState(config.model ? "" : "Connect a model");
  const [matches, setMatches] = useState<Source[]>();
  const [source, setSource] = useState<Source>(),
    [tab, setTab] = useState("Connection");
  const [theme, setTheme] = useState(() => load("theme", "Neutral"));
  const [custom, setCustom] = useState(() => load("custom", themes.Neutral));
  const input = useRef<HTMLTextAreaElement>(null),
    end = useRef<HTMLDivElement>(null);
  const messages = chats.find((c) => c.id === id)?.messages ?? [];
  const onboarding = !config.model;
  const scanning = status.count === undefined;
  const palettes = { ...themes, Custom: custom } as typeof themes;
  const palette = palettes[theme] ?? themes.Neutral;
  const current = useRef({ draft, config, roots, busy, scanning, panel });
  current.current = { draft, config, roots, busy, scanning, panel };
  function send(op: string, args: object = {}) {
    if (op === "stop") stopped.current = true;
    return request({ op, ...args }).catch((e) => {
      if (op === "ask")
        updateLast((m) => ({
          ...m,
          content: "The request could not be sent.",
        }));
      setError(String(e));
      setPending("");
      setBusy(false);
    });
  }
  function scan(paths: string[]) {
    setStatus({});
    send("scan", { roots: paths });
  }
  function updateLast(change: (m: Message) => Message) {
    setChats((prev) =>
      prev.map((c, i) =>
        i
          ? c
          : {
              ...c,
              messages: c.messages.map((m, j) =>
                j === c.messages.length - 1 ? change(m) : m,
              ),
            },
      ),
    );
  }
  useEffect(() => {
    let active = true;
    const off = subscribe(({ payload: { event, data } }) => {
      if (!active) return;
      const state = current.current;
      switch (event) {
        case "index":
          setStatus(data);
          break;
        case "error":
          setPending("");
          setError(data.message);
          if (data.op === "request") {
            setBusy(false);
            if (state.busy)
              updateLast((m) => ({ ...m, content: "Request rejected." }));
          }
          if (["ask", "models"].includes(data.op)) setOnline(false);
          if (data.op === "engine") setBusy(false);
          break;
        case "voiceModels":
          setVoiceModels({ url: state.draft.url, ids: data });
          break;
        case "audio":
          setAudio(data);
          break;
        case "models":
          setPending("");
          setModelUrl(state.draft.url);
          setModels(data);
          setOnline(true);
          setDraft((d) => ({ ...d, model: d.model || data[0] || "" }));
          break;
        case "saved":
          if (!hosted) {
            const next = [
              state.draft,
              state.config,
              ...load<(typeof defaults)[]>("profiles", []),
            ]
              .filter(
                (p, i, a) =>
                  p.model && a.findIndex((x) => x.url === p.url) === i,
              )
              .slice(0, 10);
            setProfiles(next);
            save("profiles", next);
          }
          setBackupUrl("");
          save("provider", state.draft);
          if (state.config.url !== state.draft.url) {
            setFiles([]);
            setId("");
            setQ("");
          }
          setConfig(state.draft);
          setKey("");
          setForget(false);
          setPending("");
          setPanel(state.config.model || hosted ? "" : "Choose folders");
          break;
        case "matches":
          setPending("");
          setMatches(data);
          break;
        case "sources":
          updateLast((m) => ({ ...m, sources: data }));
          break;
        case "fallback":
          routed.current = true;
          setOnline(false);
          updateLast((m) => ({
            ...m,
            endpoint: data.url,
            note: "Fallback · " + data.model,
          }));
          break;
        case "token":
          if (!routed.current) {
            setModelUrl(state.config.url);
            setOnline(true);
          }
          updateLast((m) => ({ ...m, content: m.content + data }));
          break;
        case "done":
          setBusy(false);
          updateLast((m) => ({
            ...m,
            content: stopped.current
              ? (m.content + "\n\n*Stopped*").trim()
              : m.content || "Response interrupted.",
          }));
          break;
      }
    });
    off
      .then(() => {
        if (!active) return;
        if (!hosted) scan(roots);
        if (config.model || hosted) {
          setPending("models");
          send("models", { config });
        }
      })
      .catch(() =>
        setError("Desktop engine unavailable. Launch Epictetus through Tauri."),
      );
    const narrow = matchMedia("(max-width:819px)");
    function resize() {
      setCollapsed(narrow.matches);
    }
    narrow.addEventListener("change", resize);
    const timer = setInterval(() => {
      const s = current.current;
      if (!hosted && s.roots.length && !s.busy && !s.scanning && !s.panel)
        scan(s.roots);
    }, 120000);
    return () => {
      active = false;
      off.then((f) => f());
      narrow.removeEventListener("change", resize);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!busy) {
      try {
        save("chats", chats);
      } catch {
        setError(
          "Chat storage is full. Delete older conversations to save new chats.",
        );
      }
    }
  }, [chats, busy]);
  useEffect(() => {
    if (autoScroll.current) end.current?.scrollIntoView({ block: "nearest" });
  }, [chats, id]);
  useEffect(() => {
    paint(palette);
    save("theme", theme);
  }, [theme, custom, panel, tab]);
  function show(name: string) {
    setError("");
    setQuery("");
    setMatches(undefined);
    setDraft(config);
    setKey("");
    setForget(false);
    setTab("Connection");
    setPanel(name);
    if (name) {
      setVoice(false);
      setAudio("");
    }
  }
  function fresh() {
    if (busy || reading) return;
    setVoice(false);
    setAudio("");
    show("");
    setFiles([]);
    setId("");
    setQ("");
    setTimeout(() => input.current?.focus(), 80);
  }
  function choose(chat: string) {
    if (reading) return;
    autoScroll.current = true;
    setQ("");
    setFiles([]);
    setVoice(false);
    setAudio("");
    setId(chat);
    show("");
    if (innerWidth < 820) setCollapsed(true);
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && busy && !panel) send("stop");
      if (
        !(e.ctrlKey || e.metaKey) ||
        onboarding ||
        pending ||
        panel === "Choose folders"
      )
        return;
      const key = e.key.toLowerCase();
      if (["k", "n", "b", ","].includes(key)) e.preventDefault();
      if (key === "k") show("Commands");
      if (key === "n") fresh();
      if (key === "b") setCollapsed((c) => !c);
      if (key === "," && !busy) show("Settings");
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  async function add() {
    try {
      const paths = await open({
        directory: true,
        multiple: true,
        title: "Choose knowledge folders",
      });
      if (paths?.length) changeRoots([...new Set([...roots, ...paths])]);
    } catch (e) {
      setError(String(e));
    }
  }
  function changeRoots(paths: string[]) {
    setRoots(paths);
    save("roots", paths);
    scan(paths);
  }
  function ask(recording?: string) {
    if (
      (!recording && !q.trim()) ||
      busy ||
      (scanning && mode === "library" && !recording) ||
      reading ||
      pending
    )
      return;
    setAudio("");
    autoScroll.current = true;
    routed.current = false;
    stopped.current = false;
    const next =
      id || Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
    // Never replay a turn to a provider that did not receive it originally.
    const history = [];
    for (const message of messages.slice(-4).reverse()) {
      if (message.endpoint !== config.url) break;
      history.unshift({
        role: message.role,
        content: message.content.slice(0, 1800),
      });
    }
    const chat: Chat = {
      id: next,
      messages: [
        ...messages,
        {
          role: "user",
          content: recording ? "Voice message" : q.trim(),
          note: files.length
            ? files.length + " attached · this turn only"
            : undefined,
          endpoint: config.url,
        },
        { role: "assistant", content: "", endpoint: config.url },
      ],
    };
    setChats([chat, ...chats.filter((c) => c.id !== next)]);
    setId(next);
    setBusy(true);
    setError("");
    if (!recording) setQ("");
    send("ask", {
      recording,
      mode,
      q: recording ? "Answer the spoken question." : q.trim(),
      config,
      history,
      effort: level ? levels[level].toLowerCase() : undefined,
      fallback,
      files: recording ? [] : files.map(({ type, data }) => ({ type, data })),
    });
    if (!recording) setFiles([]);
  }
  function submit(op: string) {
    setError("");
    setPending(op);
    send(op, { config: { ...draft, key, forget } });
  }
  const commands: [string, string, () => void, Chat?][] = [
    ["New conversation", "N", fresh],
    [
      "Toggle sidebar",
      "B",
      () => {
        setCollapsed(!collapsed);
        show("");
      },
    ],
    ["Settings", ",", () => show("Settings")],
    ["Search library", "", () => show("Search library")],
    ["Manage folders", "", () => show("Folders")],
    [
      "Refresh index",
      "",
      () => {
        scan(roots);
        show("");
      },
    ],
    ...chats.map(
      (c) =>
        [c.messages[0].content, "", () => choose(c.id), c] as [
          string,
          string,
          () => void,
          Chat,
        ],
    ),
  ];
  const issue = error && (
    <div className="error" role="alert">
      {error}
      <Icon title="Dismiss" action={() => setError("")}>
        <X />
      </Icon>
    </div>
  );
  const warning = (url: string) =>
    remote(url) && (
      <div className="warning">
        Remote provider at {url} receives your question, retrieved passages and
        up to four previous messages.
        {url.startsWith("http:")
          ? " HTTP sends these and any key unencrypted."
          : ""}
      </div>
    );
  const folders = (
    <div className="stack">
      <p>
        {hosted
          ? "The server indexes the read-only /documents mount. Update the mount on the host to change folders."
          : "Epictetus reads your files without modifying them and checks for changes automatically."}
      </p>
      {!hosted && (
        <Button variant="outline" onClick={add}>
          <FolderPlus />
          Add folders
        </Button>
      )}
      {roots.map((r) => (
        <div className="row" key={r}>
          <FolderOpen />
          <span className="flex-1 break-all">{r}</span>
          {!hosted && (
            <Icon
              title={"Remove " + r}
              action={() => changeRoots(roots.filter((x) => x !== r))}
            >
              <X />
            </Icon>
          )}
        </div>
      ))}
      <div className="row muted">
        {scanning ? (
          <>
            <LoaderCircle className="animate-spin" />
            {status.n} / {status.total} · {status.name}
          </>
        ) : (
          <>
            <Check />
            {status.count} indexed {status.count === 1 ? "file" : "files"}
            <Icon action={() => scan(roots)} title="Refresh index">
              <RefreshCw />
            </Icon>
          </>
        )}
      </div>
      {status.errors?.map((e, i) => (
        <small className="error" key={i}>
          {e}
        </small>
      ))}
      <Button variant="default" onClick={() => show("")}>
        {roots.length ? "Start chatting" : "Continue without folders"}
        <ArrowRight />
      </Button>
    </div>
  );
  const connection = (
    <fieldset disabled={!!pending} className="stack">
      {hosted ? (
        <div className="server">
          <div className="row">
            <Server />
            {draft.provider} · Managed by server
          </div>
          <p>{draft.url}</p>
        </div>
      ) : (
        <>
          <div className="switch">
            {["Ollama", "OpenAI compatible"].map((p) => (
              <button
                key={p}
                aria-pressed={draft.provider === p}
                onClick={() => {
                  if (p !== draft.provider) {
                    setDraft({
                      ...draft,
                      provider: p,
                      url:
                        p === "Ollama"
                          ? defaults.url
                          : "https://api.openai.com/v1",
                      model: "",
                      useKey: false,
                    });
                    setModels([]);
                    setOnline(false);
                    setKey("");
                    setForget(false);
                  }
                }}
              >
                {p}
              </button>
            ))}
          </div>
          <label>
            Base URL
            <input
              value={draft.url}
              onChange={(e) => {
                setDraft({
                  ...draft,
                  url: e.target.value,
                  model: "",
                  useKey: false,
                });
                setOnline(false);
                setModels([]);
                setKey("");
                setForget(false);
              }}
            />
          </label>
          <label>
            API key <span className="muted font-normal">· Optional</span>
            <input
              type="password"
              autoComplete="off"
              placeholder={
                draft.useKey
                  ? "Stored in system keychain"
                  : "Stored only in your system keychain"
              }
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setDraft({
                  ...draft,
                  useKey:
                    !!e.target.value ||
                    (draft.url === config.url && config.useKey),
                });
                setForget(false);
                setOnline(false);
              }}
            />
          </label>
          {config.useKey && draft.url === config.url && !key && (
            <label className="row">
              <input
                type="checkbox"
                checked={forget}
                onChange={(e) => {
                  setForget(e.target.checked);
                  setDraft({ ...draft, useKey: !e.target.checked });
                }}
              />
              Delete saved key on save
            </label>
          )}
        </>
      )}
      <div className="flex items-end gap-2 modelField">
        <label className="flex-1 min-w-0">
          Model ID
          <input
            list="models"
            value={draft.model}
            placeholder="Discover or enter a model"
            onChange={(e) => setDraft({ ...draft, model: e.target.value })}
          />
          <datalist id="models">
            {modelUrl === draft.url &&
              models.map((m) => <option key={m}>{m}</option>)}
          </datalist>
        </label>
        <Button variant="outline" onClick={() => submit("models")}>
          {pending === "models" ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <RefreshCw />
          )}
          Test & discover
        </Button>
      </div>
      {online && modelUrl === draft.url && (
        <small className="row accent">
          <Check />
          Connected · {models.length} models available
        </small>
      )}
      {warning(draft.url)}
      <Button
        variant="default"
        disabled={!draft.model.trim() || !draft.url.trim()}
        onClick={() => submit("save")}
      >
        {pending === "save"
          ? "Saving…"
          : onboarding
            ? "Continue"
            : "Save connection"}
        <ArrowRight />
      </Button>
    </fieldset>
  );
  return (
    <MotionConfig reducedMotion="user">
      <div className="shell">
        {!collapsed && (
          <button
            className="scrim"
            aria-label="Dismiss sidebar"
            onClick={() => setCollapsed(true)}
          />
        )}
        {!collapsed && (
          <motion.aside
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <div className="row brand">
              <Logo />
              Epictetus
              <span className="flex-1" />
              <Icon title="Collapse sidebar" action={() => setCollapsed(true)}>
                <PanelLeft />
              </Icon>
            </div>
            <Button
              variant="outline"
              className="nav"
              disabled={busy}
              onClick={fresh}
            >
              <Plus />
              New chat<kbd>{shortcut} N</kbd>
            </Button>
            <Button className="nav" onClick={() => show("Commands")}>
              <Search />
              Search chats<kbd>{shortcut} K</kbd>
            </Button>
            <Button
              className="nav"
              disabled={busy}
              onClick={() => show("Folders")}
            >
              <FolderOpen />
              Folders<span className="ml-auto muted">{roots.length}</span>
            </Button>
            <Button
              className="nav"
              disabled={busy || reading || !!pending}
              onClick={() => show("Search library")}
            >
              <BookOpen />
              Search library
            </Button>
            <h4>Conversations</h4>
            <div className="history">
              {!chats.length && <p>Your chats will appear here.</p>}
              {chats.map((c) => (
                <div
                  className={"row chat " + (id === c.id ? "selected" : "")}
                  key={c.id}
                >
                  <button
                    className="truncate flex-1 text-left"
                    disabled={busy}
                    onClick={() => choose(c.id)}
                  >
                    {c.messages[0].content}
                  </button>
                  <Icon
                    disabled={busy}
                    title="Delete conversation"
                    action={() => {
                      setDeleting(c.id);
                      show("Delete conversation?");
                    }}
                  >
                    <Trash2 />
                  </Icon>
                </div>
              ))}
            </div>
            <Button
              className="nav small"
              disabled={busy}
              onClick={() => show("Folders")}
            >
              {scanning ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Indexing {status.n}/{status.total}
                </>
              ) : (
                <>
                  <Layers3 />
                  {status.count} {status.count === 1 ? "file" : "files"} indexed{" "}
                  {status.errors?.length ? "· Review" : ""}
                </>
              )}
            </Button>
            <Button
              className="nav"
              disabled={busy || reading || !!pending}
              onClick={() => show("Settings")}
            >
              <Settings2 />
              Settings<kbd>{shortcut} ,</kbd>
            </Button>
          </motion.aside>
        )}
        <main>
          <header>
            {collapsed && (
              <Icon title="Open sidebar" action={() => setCollapsed(false)}>
                <PanelLeft />
              </Icon>
            )}
            <Button
              disabled={busy || reading || !!pending}
              aria-label={"Choose model · " + config.model}
              onClick={() => {
                show("Models");
                setPending("models");
                send("models", { config });
              }}
            >
              <span
                title={
                  online && modelUrl === config.url
                    ? "Connected"
                    : "Connection unverified"
                }
                aria-label={
                  online && modelUrl === config.url
                    ? "Connected"
                    : "Connection unverified"
                }
                className={
                  online && modelUrl === config.url ? "dot online" : "dot"
                }
              />
              <span className="truncate">{config.model || "Choose model"}</span>
              <ChevronDown />
            </Button>
            <div className="flex-1" />
            <span className="row small muted privacy">
              <ShieldCheck />
              {remote(config.url) ? "Remote model" : "Local model"}
            </span>
            {hosted && (
              <Icon title="Lock library" action={lock}>
                <LockKeyhole />
              </Icon>
            )}
            <Icon title="Commands" action={() => show("Commands")}>
              <Command />
            </Icon>
          </header>
          <section
            onScroll={(e) => {
              const el = e.currentTarget;
              autoScroll.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 100;
            }}
            className={messages.length ? "thread" : "welcome"}
          >
            {messages.length ? (
              <div className="column">
                {messages.map((m, i) =>
                  m.role === "user" ? (
                    <div key={i} className="question">
                      {m.content}
                      {m.note && <div className="small muted">{m.note}</div>}
                    </div>
                  ) : (
                    <article key={i}>
                      <div className="row font-semibold mb-3">
                        <Logo />
                        Epictetus{" "}
                        {m.note && (
                          <span className="small muted">{m.note}</span>
                        )}
                        {m.content && (
                          <div className="row ml-auto muted">
                            <Icon
                              title="Copy answer"
                              action={async () => {
                                try {
                                  await navigator.clipboard.writeText(
                                    m.content,
                                  );
                                  setCopied(id + i);
                                  setTimeout(() => setCopied(""), 1600);
                                } catch {
                                  setError(
                                    "Clipboard unavailable. Select and copy the answer manually.",
                                  );
                                }
                              }}
                            >
                              {copied === id + i ? <Check /> : <Copy />}
                            </Icon>
                            {i === messages.length - 1 && !busy && (
                              <Icon
                                title="Edit last question"
                                action={() => {
                                  setQ(messages[i - 1].content);
                                  input.current?.focus();
                                }}
                              >
                                <RotateCcw />
                              </Icon>
                            )}
                          </div>
                        )}
                      </div>
                      {m.content ? (
                        <Suspense fallback={m.content}>
                          <Answer
                            {...m}
                            preview={(s) => {
                              setSource(s);
                              show("Source preview");
                            }}
                          />
                        </Suspense>
                      ) : (
                        <span className="muted">
                          {m.sources
                            ? "Generating an answer…"
                            : "Searching your library…"}
                        </span>
                      )}
                    </article>
                  ),
                )}
                <div ref={end} />
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="column"
              >
                <h1>What can I help with?</h1>
              </motion.div>
            )}
          </section>
          <div className="column compose">
            {scanning && (
              <div className="small muted row scan" role="status">
                <LoaderCircle className="animate-spin" />
                <span className="truncate">
                  {status.total
                    ? "Indexing " +
                      status.n +
                      " of " +
                      status.total +
                      " · " +
                      status.name
                    : "Scanning your library…"}
                </span>
              </div>
            )}
            {!panel && issue}
            {fallback && (
              <div className="route small">
                Fallback enabled · Question, sources and attachments may go to{" "}
                {fallback.url} ({fallback.model})
              </div>
            )}
            {voice && supportsVoice(config.model) && (
              <ModelVoice
                key={config.model}
                model={config.model}
                url={config.url}
                send={ask}
                reply={audio}
                busy={busy || !!pending || reading}
                close={() => {
                  setVoice(false);
                  setAudio("");
                }}
              />
            )}
            {voice && !supportsVoice(config.model) && (
              <Voice
                busy={busy}
                reply={messages.at(-1)?.content || ""}
                append={(text) => {
                  setQ((old) => (old + " " + text).trim().slice(0, 32000));
                  input.current?.focus();
                }}
                close={() => setVoice(false)}
              />
            )}
            <AnimatePresence>
              {thinking && (
                <motion.div
                  className="voiceBox"
                  initial={{ opacity: 0, y: 10, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16 }}
                >
                  <div className="row">
                    <strong>Thinking level</strong>
                    <motion.span
                      className="ml-auto accent font-semibold"
                      key={level}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      {levels[level]}
                    </motion.span>
                    <Icon
                      title="Close thinking controls"
                      action={() => setThinking(false)}
                    >
                      <X />
                    </Icon>
                  </div>
                  <Slider
                    min="0"
                    max="3"
                    step="1"
                    value={level}
                    aria-label="Reasoning effort"
                    aria-valuetext={levels[level]}
                    onChange={(e) => setLevel(Number(e.target.value))}
                  />
                  <div className="flex justify-between small">
                    {levels.map((l, i) => (
                      <button
                        className="level"
                        aria-pressed={level === i}
                        key={l}
                        onClick={() => setLevel(i)}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  <p className="small muted">
                    Auto uses model defaults. Other levels adjust reasoning on
                    supported models or guide how carefully the model checks
                    evidence.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="composer">
              <input
                hidden
                style={{ display: "none" }}
                ref={picker}
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.txt,.md,.csv,.json,.py,.js,.ts"
                onChange={async (e) => {
                  const selected = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (files.length + selected.length > 3) {
                    setError("Attach up to three files.");
                    return;
                  }
                  setReading(true);
                  setError("");
                  try {
                    const next = await Promise.all(selected.map(readFile));
                    setFiles([...files, ...next]);
                  } catch (error) {
                    setError(String(error));
                  } finally {
                    setReading(false);
                  }
                }}
              />
              {reading && <p role="status">Preparing files…</p>}
              {files.length > 0 && (
                <>
                  <div className="attachments">
                    {files.map((f, i) => (
                      <button
                        className="chip"
                        key={i}
                        title={"Remove " + f.name}
                        onClick={() =>
                          setFiles(files.filter((_, j) => j !== i))
                        }
                      >
                        {f.type === "image" ? (
                          <img
                            width="28"
                            height="28"
                            alt=""
                            src={"data:image/jpeg;base64," + f.data}
                          />
                        ) : (
                          <FileText />
                        )}
                        <span className="truncate">{f.name}</span>
                        <X />
                      </button>
                    ))}
                  </div>
                  <p className="small muted break-all">
                    Sent once to {config.url}. Images need vision support. Text
                    is saved with the chat.
                  </p>
                </>
              )}

              <textarea
                ref={input}
                aria-label="Message"
                placeholder="Ask anything"
                maxLength={32000}
                rows={2}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    ask();
                  }
                }}
              />
              <div className="row">
                <Icon
                  disabled={busy || reading}
                  title="Attach images or text files"
                  action={() => picker.current?.click()}
                >
                  <Plus />
                </Icon>
                <button
                  type="button"
                  className="effort"
                  aria-label="Thinking level"
                  aria-expanded={thinking}
                  onClick={() => setThinking(!thinking)}
                >
                  <Brain />
                  {level ? levels[level] : "Think"}
                </button>
                <select
                  className="routing"
                  aria-label="Library use"
                  title="Auto checks for relevant files. Chat skips retrieval. Library always searches."
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                >
                  <option value="auto">Auto</option>
                  <option value="chat">Chat</option>
                  <option value="library">Library</option>
                </select>
                <Button
                  aria-label="Choose folders"
                  disabled={busy}
                  onClick={() => show("Folders")}
                >
                  <FolderOpen />
                  <span className="folderLabel">
                    {roots.length
                      ? roots.length +
                        " folder" +
                        (roots.length === 1 ? "" : "s")
                      : "Add folders"}
                  </span>
                  <ChevronDown />
                </Button>
                <div className="flex-1" />
                <button
                  className="voiceToggle"
                  aria-label="Voice mode"
                  title="Voice mode"
                  aria-pressed={voice}
                  onClick={() => {
                    setAudio("");
                    setVoice(!voice);
                    setThinking(false);
                  }}
                >
                  <AudioLines />
                </button>
                <Button
                  variant="default"
                  size="icon"
                  aria-label={busy ? "Stop response" : "Send message"}
                  disabled={
                    !busy &&
                    (!q.trim() ||
                      (mode === "library" && scanning) ||
                      reading ||
                      !!pending)
                  }
                  onClick={() => (busy ? send("stop") : ask())}
                >
                  {busy ? <Square fill="currentColor" /> : <ArrowUp />}
                </Button>
              </div>
            </div>
            {remote(config.url) ? (
              warning(config.url)
            ) : (
              <div className="hint">
                {messages.length
                  ? "Check important answers against the sources."
                  : ""}
              </div>
            )}
          </div>
        </main>
      </div>
      <Dialog.Root
        open={!!panel}
        onOpenChange={(v) => {
          if (!v && !onboarding && !pending && panel !== "Choose folders")
            show("");
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay
            className={
              "overlay " +
              (onboarding || panel === "Choose folders" ? "intro" : "")
            }
          />
          <Dialog.Content
            aria-describedby={undefined}
            className={
              "dialog " +
              (onboarding || panel === "Choose folders" ? "wizard" : "")
            }
          >
            {onboarding || panel === "Choose folders" ? (
              <div className="row brand">
                <Logo />
                Epictetus
                <span className="ml-auto small muted">
                  {hosted
                    ? "Self-hosted"
                    : "Step " + (onboarding ? "1" : "2") + " of 2"}
                </span>
              </div>
            ) : (
              <Dialog.Close asChild>
                <Button
                  size="icon"
                  aria-label="Close"
                  className="absolute top-4 right-4"
                >
                  <X />
                </Button>
              </Dialog.Close>
            )}
            <Dialog.Title>{panel}</Dialog.Title>
            {onboarding && (
              <p className="mb-5">
                {hosted
                  ? "Select a chat model. Your files and search index stay on the server."
                  : "Choose where answers come from. Your files and search index stay on this device."}
              </p>
            )}
            {panel === "Settings" && (
              <div className="switch mb-5">
                {["Connection", "Appearance", "Retrieval"].map((t) => (
                  <button
                    disabled={!!pending}
                    key={t}
                    aria-pressed={tab === t}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
            {(onboarding || (panel === "Settings" && tab === "Connection")) &&
              connection}
            {panel === "Settings" && tab === "Appearance" && (
              <div className="stack">
                {Object.entries(palettes)
                  .filter(
                    ([k]) => k !== "Custom" || localStorage.getItem("custom"),
                  )
                  .map(([k, p]) => (
                    <Button
                      key={k}
                      className="nav"
                      onMouseEnter={() => paint(p)}
                      onMouseLeave={() => paint(palette)}
                      onFocus={() => paint(p)}
                      onBlur={() => paint(palette)}
                      onClick={() => setTheme(k)}
                    >
                      {[p.background, p.sidebar, p.foreground, p.accent].map(
                        (c, i) => (
                          <span
                            key={i}
                            className="swatch"
                            style={{ background: c }}
                          />
                        ),
                      )}
                      {k}
                      {theme === k && <Check className="ml-auto" />}
                    </Button>
                  ))}
                <div className="row">
                  <label className="flex-1">
                    Import JSON
                    <input
                      type="file"
                      accept=".json"
                      onChange={async (e) => {
                        try {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 65536)
                            throw Error("Choose a theme under 64 KB.");
                          const p = parsePalette(await file.text());
                          save("custom", p);
                          setCustom(p);
                          setTheme("Custom");
                          setError("");
                        } catch (e) {
                          setError(String(e));
                        }
                      }}
                    />
                  </label>
                  <Button
                    variant="outline"
                    onClick={async () => {
                      try {
                        await exportTheme(JSON.stringify(palette, null, 2));
                      } catch (e) {
                        setError(String(e));
                      }
                    }}
                  >
                    Export JSON
                  </Button>
                </div>
              </div>
            )}
            {panel === "Settings" && tab === "Retrieval" && (
              <div className="stack">
                <p>
                  Combine semantic similarity and keyword matches. Only the top
                  passages within this character budget are included.
                </p>
                <label>
                  Maximum passages · {draft.limit}
                  <Slider
                    min="1"
                    max="20"
                    value={draft.limit}
                    onChange={(e) =>
                      setDraft({ ...draft, limit: +e.target.value })
                    }
                  />
                </label>
                <label>
                  Evidence characters · {draft.budget}
                  <Slider
                    min="500"
                    max="40000"
                    step="500"
                    value={draft.budget}
                    onChange={(e) =>
                      setDraft({ ...draft, budget: +e.target.value })
                    }
                  />
                </label>
                <Button
                  variant="default"
                  onClick={() => {
                    const next = {
                      ...config,
                      budget: draft.budget,
                      limit: draft.limit,
                    };
                    save("provider", next);
                    setConfig(next);
                    show("");
                  }}
                >
                  Save retrieval settings
                </Button>
              </div>
            )}
            {["Folders", "Choose folders"].includes(panel) && folders}
            {panel === "Models" && (
              <div className="stack">
                <input
                  placeholder="Search models"
                  aria-label="Search models"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="small muted">
                  {pending
                    ? "Refreshing provider list…"
                    : config.provider +
                      " · " +
                      (modelUrl === config.url ? models.length : 0) +
                      " discovered"}
                </div>
                <div className="modelList">
                  {[
                    ...new Set([
                      config.model,
                      ...(modelUrl === config.url ? models : []),
                    ]),
                  ]
                    .filter(
                      (m) =>
                        m &&
                        m.toLowerCase().includes(query.trim().toLowerCase()),
                    )
                    .map((m) => (
                      <Button
                        disabled={!!pending}
                        className="nav"
                        key={m}
                        onClick={() => {
                          const next = { ...config, model: m };
                          save("provider", next);
                          setConfig(next);
                          show("");
                        }}
                      >
                        {m}
                        {supportsVoice(m) && (
                          <span className="row small accent">
                            <AudioLines />
                            Voice
                          </span>
                        )}
                        {m === config.model && <Check />}
                      </Button>
                    ))}
                </div>
                {!hosted &&
                  backups.map((p) => (
                    <Button
                      className="nav"
                      key={p.url}
                      onClick={() => {
                        const next = profiles.find((x) => x.url === p.url)!;
                        setConfig(next);
                        save("provider", next);
                        setBackupUrl("");
                        setOnline(false);
                        fresh();
                      }}
                    >
                      <Server />
                      <span className="truncate">
                        {p.model} · {p.url}
                      </span>
                    </Button>
                  ))}
                {backups.length > 0 && (
                  <label>
                    Fallback provider
                    <select
                      className="backup"
                      value={backupUrl}
                      onChange={(e) => setBackupUrl(e.target.value)}
                    >
                      <option value="">Off</option>
                      {backups.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.model} · {p.url}
                        </option>
                      ))}
                    </select>
                    <span className="small muted">
                      Retry a failed request with its passages and files.
                      Earlier messages stay private.
                    </span>
                  </label>
                )}
                <Button variant="outline" onClick={() => show("Settings")}>
                  <Settings2 />
                  Connection settings
                </Button>
              </div>
            )}
            {panel === "Search library" && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!query.trim() || pending || scanning || busy) return;
                  setPending("search");
                  setMatches(undefined);
                  setError("");
                  send("search", { q: query.trim(), config });
                }}
              >
                <p className="muted small">
                  Search indexed passages without contacting the chat model.
                </p>
                <div className="row">
                  <input
                    autoFocus
                    aria-label="Search passages"
                    placeholder="Type a phrase or question"
                    disabled={!!pending}
                    value={query}
                    maxLength={32000}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setMatches(undefined);
                    }}
                  />
                  <Button
                    variant="default"
                    disabled={busy || !!pending || scanning || !query.trim()}
                  >
                    {pending ? "Searching…" : "Search"}
                  </Button>
                </div>
                {scanning && <p role="status">Indexing files…</p>}
                {matches && (
                  <p role="status" className="small muted">
                    {matches.length
                      ? matches.length +
                        " matching passage" +
                        (matches.length === 1 ? "" : "s")
                      : "No matching passages. Try a different phrase."}
                  </p>
                )}
                {matches?.map((item, i) => (
                  <details className="passage" key={i}>
                    <summary>
                      <strong>{item.path.split(/[\\/]/).pop()}</strong> ·{" "}
                      {item.section}
                    </summary>
                    <div className="small muted my-2">{item.path}</div>
                    <p className="whitespace-pre-wrap">{item.body}</p>
                  </details>
                ))}
              </form>
            )}
            {panel === "Source preview" && source && (
              <div className="stack">
                <strong className="break-all">{source.path}</strong>
                <span>{source.section}</span>
                <pre className="whitespace-pre-wrap break-words">
                  {source.body}
                </pre>
              </div>
            )}
            {panel === "Delete conversation?" && (
              <div className="stack">
                <p>
                  Delete this conversation and its saved passages from this
                  device? This cannot be undone.
                </p>
                <div className="row justify-end">
                  <Button onClick={() => show("")}>Cancel</Button>
                  <Button
                    variant="outline"
                    className="danger"
                    onClick={() => {
                      setChats(chats.filter((c) => c.id !== deleting));
                      if (id === deleting) setId("");
                      show("");
                    }}
                  >
                    Delete conversation
                  </Button>
                </div>
              </div>
            )}
            {panel === "Commands" && (
              <div className="stack">
                <input
                  autoFocus
                  aria-label="Search"
                  placeholder="Search commands and conversations…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {commands
                  .filter(
                    ([s, , , chat]) =>
                      s.toLowerCase().includes(query.toLowerCase()) ||
                      chat?.messages.some((m) =>
                        m.content.toLowerCase().includes(query.toLowerCase()),
                      ),
                  )
                  .map(([s, k, f], i) => (
                    <Button
                      disabled={busy || reading || !!pending}
                      key={i}
                      className="nav"
                      onClick={f}
                    >
                      <MessageSquare />
                      <span className="truncate">{s}</span>
                      {k && <kbd>Ctrl / ⌘ {k}</kbd>}
                    </Button>
                  ))}
              </div>
            )}
            {issue}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </MotionConfig>
  );
}
paint(themes.Neutral);
createRoot(document.getElementById("root")!).render(
  hosted ? <Hosted /> : <App />,
);
