"use client";
// Voice ordering kiosk: greet, listen (ElevenLabs Scribe), let the agent edit the
// cart (LLM via OpenRouter, tool calling), say its reply (ElevenLabs voice), repeat.
// The screen shows the cart as it builds and only the kiosk's latest line, no
// transcript. When the customer is ready the agent sends the charge to the phone
// terminal and the kiosk waits for the tap.
import { useEffect, useRef, useState } from "react";
import { BillStatus, Nav, api, fmt, useBill } from "@/components/epos";

const STATUS = {
  idle: "",
  speaking: "",
  listening: "Listening… stops when you pause, or tap to finish",
  thinking: "One moment…",
  waiting: "Tap the mic to talk",
  paying: "Tap your phone on the terminal to pay",
  done: "",
};

export default function VoiceOrder() {
  const [menu, setMenu] = useState([]);
  const [settings, setSettings] = useState(null);
  const [voice, setVoice] = useState(null);
  const [phase, setPhase] = useState("idle");
  const [lines, setLines] = useState([]);
  const [total, setTotal] = useState(0);
  const [said, setSaid] = useState(""); // the kiosk's latest line, the only words on screen
  const [sent, setSent] = useState(null);
  const [bill, setBill] = useBill(sent);
  const [level, setLevel] = useState(0);
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");

  const session = useRef(0);
  const basketRef = useRef([]);
  const historyRef = useRef([]); // the conversation, sent to the agent for context but never shown
  const stopRef = useRef(null);
  const audioRef = useRef(null);
  const streamRef = useRef(null);
  const ctxRef = useRef(null);
  const voiceRef = useRef(null);

  useEffect(() => {
    api("/api/menu").then((d) => {
      setMenu(d.menu);
      setSettings(d.settings);
      setVoice(d.voice);
      voiceRef.current = d.voice;
    });
  }, []);
  const alive = (s) => s === session.current;
  const remember = (role, text) => (historyRef.current = [...historyRef.current, { role, text }]);

  async function speak(text) {
    remember("kiosk", text);
    setSaid(text);
    setPhase("speaking");
    if (voiceRef.current?.tts) {
      try {
        const r = await fetch("/api/voice/tts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
        const url = URL.createObjectURL(await r.blob());
        const a = new Audio(url);
        audioRef.current = a;
        await a.play();
        await new Promise((res) => {
          a.onended = res;
          a.onpause = res;
        });
        URL.revokeObjectURL(url);
        return;
      } catch (e) {
        disable("tts", `ElevenLabs voice failed (${e.message}). Using the browser voice.`);
      }
    }
    if ("speechSynthesis" in window) {
      await new Promise((res) => {
        const u = new SpeechSynthesisUtterance(text);
        u.onend = res;
        u.onerror = res;
        speechSynthesis.speak(u);
      });
    }
  }

  // Record until the customer stops talking (simple level-based end-of-speech).
  async function record() {
    streamRef.current ??= await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    const stream = streamRef.current;
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const ctx = (ctxRef.current ??= new AudioContext());
    if (ctx.state === "suspended") await ctx.resume();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    const buf = new Float32Array(an.fftSize);

    return new Promise((resolve) => {
      let spoke = false;
      let raf;
      const t0 = performance.now();
      let lastLoud = t0;
      const finish = () => rec.state !== "inactive" && rec.stop();
      stopRef.current = () => {
        spoke = true; // a manual stop always sends what we have
        finish();
      };
      rec.onstop = () => {
        cancelAnimationFrame(raf);
        src.disconnect();
        stopRef.current = null;
        setLevel(0);
        resolve(spoke && chunks.length ? new Blob(chunks, { type: rec.mimeType }) : null);
      };
      const tick = () => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        setLevel(Math.min(1, rms * 10));
        const now = performance.now();
        if (rms > 0.02) {
          spoke = true;
          lastLoud = now;
        }
        if ((spoke && now - lastLoud > 1300) || now - t0 > 15000 || (!spoke && now - t0 > 8000)) return finish();
        raf = requestAnimationFrame(tick);
      };
      rec.start(250);
      tick();
    });
  }

  function browserRecognise() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) throw new Error("This browser has no speech recognition. Set ELEVENLABS_API_KEY or use Chrome.");
    return new Promise((resolve) => {
      const r = new SR();
      r.lang = "en-GB";
      r.interimResults = false;
      let text = "";
      r.onresult = (e) => (text = e.results[0][0].transcript);
      r.onend = () => {
        stopRef.current = null;
        resolve(text);
      };
      r.onerror = () => {};
      stopRef.current = () => r.stop();
      r.start();
    });
  }

  function disable(service, message) {
    voiceRef.current = { ...voiceRef.current, [service]: false };
    setVoice(voiceRef.current);
    setErr(message);
  }

  async function listen() {
    if (!window.isSecureContext) {
      throw new Error(
        `The microphone only works over HTTPS or on localhost. Open this page with \`tailscale serve\` (https://…ts.net) or type below.`,
      );
    }
    setPhase("listening");
    if (!voiceRef.current?.stt) return browserRecognise();
    const blob = await record();
    if (!blob) return "";
    setPhase("thinking");
    try {
      const fd = new FormData();
      fd.append("file", blob, blob.type.includes("mp4") ? "speech.mp4" : "speech.webm");
      const r = await fetch("/api/voice/stt", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? `STT HTTP ${r.status}`);
      return j.text;
    } catch (e) {
      // e.g. a key without the speech_to_text permission: ask again and use the browser's recogniser
      disable("stt", `ElevenLabs speech-to-text failed (${e.message}). Using the browser's speech recognition.`);
      await speak("Sorry, could you say that again?");
      setPhase("listening");
      return browserRecognise();
    }
  }

  /** One turn: what the customer said -> the agent edits the cart and replies. Returns true to keep listening. */
  async function handle(text, s) {
    remember("customer", text);
    setPhase("thinking");
    const r = await api("/api/voice/agent", {
      body: { transcript: text, basket: basketRef.current, history: historyRef.current.slice(0, -1) },
    });
    if (!alive(s)) return false;
    basketRef.current = r.basket;
    setLines(r.lines);
    setTotal(r.total);
    if (r.order) setSent(r.order); // the agent sent the charge to the terminal
    await speak(r.reply);
    if (!alive(s)) return false;
    if (r.order) {
      setPhase("paying");
      return false;
    }
    return true;
  }

  async function converse(s) {
    try {
      while (alive(s)) {
        const text = await listen();
        if (!alive(s)) return;
        if (!text?.trim()) return setPhase("waiting");
        if (!(await handle(text, s))) return;
      }
    } catch (e) {
      if (!alive(s)) return;
      setErr(e.message);
      setPhase("waiting");
    }
  }

  function reset() {
    session.current++;
    stopRef.current?.();
    audioRef.current?.pause();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    basketRef.current = [];
    historyRef.current = [];
    setSaid("");
    setLines([]);
    setTotal(0);
    setSent(null);
    setErr("");
    setPhase("idle");
  }

  async function start() {
    reset();
    const s = session.current;
    await speak(`Hi, welcome to ${settings?.label ?? "the café"}. What can I get you?`);
    if (alive(s)) converse(s);
  }

  function mic() {
    if (phase === "idle" || phase === "done") return start();
    if (phase === "listening") return stopRef.current?.();
    if (phase === "waiting") return converse(session.current);
  }

  async function submitTyped(e) {
    e.preventDefault();
    const text = typed.trim();
    if (!text || phase !== "waiting") return;
    setTyped("");
    const s = session.current;
    try {
      if (await handle(text, s)) converse(s);
    } catch (e) {
      setErr(e.message);
      setPhase("waiting");
    }
  }

  // The phone reports the tap/payment; close out the order out loud.
  useEffect(() => {
    if (phase !== "paying" || !bill || bill.status === "pending") return;
    const s = session.current;
    (async () => {
      if (bill.status === "paid") {
        await speak("Payment received, thank you! Your order's on its way.");
        if (!alive(s)) return;
        setPhase("done");
        setTimeout(() => alive(s) && reset(), 6000);
      } else {
        await speak("That payment didn't go through. Let's start again.");
        if (alive(s)) reset();
      }
    })();
  }, [bill?.status, phase]);

  const engine = voice
    ? [
        voice.stt ? "ElevenLabs ears" : "browser ears",
        voice.tts ? "ElevenLabs voice" : "browser voice",
        voice.llm ? "LLM via OpenRouter" : "keyword parser",
      ].join(" · ")
    : "";

  const cats = [...new Set(menu.map((m) => m.cat))];

  return (
    <main className="kiosk">
      <Nav active="voice" />

      <section className="cart">
        <header className="cart-head">
          <h3>Your order</h3>
          {phase !== "idle" && (
            <button className="ghost small" onClick={reset}>
              Start over
            </button>
          )}
        </header>
        {lines.length === 0 ? (
          <p className="cart-empty">Say things like “two flat whites and a croissant”.</p>
        ) : (
          <ul className="cart-lines">
            {lines.map((l) => (
              // keyed on qty too, so a line flashes when it changes
              <li key={`${l.id}:${l.qty}`}>
                <span className="cart-qty">{l.qty}</span>
                <span className="cart-name">{l.name}</span>
                <b>{fmt(l.price * l.qty)}</b>
              </li>
            ))}
          </ul>
        )}
        {lines.length > 0 && (
          <div className="cart-total">
            <span>Total</span>
            <b>{fmt(total)}</b>
          </div>
        )}
      </section>

      <aside className="side">
        {/* once the charge is sent the menu has done its job: show the bill in its place */}
        {bill ? (
          <>
            <h3>Payment</h3>
            <BillStatus bill={bill} onChange={setBill} big />
          </>
        ) : (
          <h3>Menu</h3>
        )}
        {!bill &&
          cats.map((c) => (
            <div key={c} className="menu-cat">
              <h4>{c}</h4>
              {menu
                .filter((m) => m.cat === c)
                .map((m) => (
                  <div className="line" key={m.id}>
                    <span>{m.name}</span>
                    <b>{fmt(m.price)}</b>
                  </div>
                ))}
            </div>
          ))}
        <p className="muted small engine">{engine}</p>
      </aside>

      <footer className="voicebar">
        <button
          className={`orb ${phase}`}
          style={{ "--lvl": level }}
          onClick={mic}
          disabled={phase === "thinking" || phase === "speaking" || phase === "paying"}
          aria-label="Microphone"
        >
          <svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor">
            <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V22h2v-3.08A7 7 0 0 0 19 12h-2Z" />
          </svg>
        </button>
        <div className="caption">
          <p className="said" aria-live="polite">
            {said || "Tap to start your order"}
          </p>
          {STATUS[phase] && <p className="status">{STATUS[phase]}</p>}
          {phase === "waiting" && (
            <form className="typed" onSubmit={submitTyped}>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="…or type your order" />
            </form>
          )}
          {err && <p className="err">{err}</p>}
        </div>
      </footer>
    </main>
  );
}
