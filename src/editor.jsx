import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Player } from "@remotion/player";
import {
  Upload,
  Download,
  Plus,
  Film,
  Music2,
  Layers,
  SlidersHorizontal,
  Sparkles,
  FilePlus2,
  ArrowLeft,
  ArrowRight,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
  RotateCcw,
  MonitorPlay,
  Scissors,
  LoaderCircle,
  Replace,
  AudioLines,
  FolderOpen,
} from "lucide-react";
import { Montage } from "./Composition";
import {
  autoEdit,
  layout,
  formats,
  transitions,
  fps,
  clamp,
} from "./engine.mjs";
import { analyze, cover } from "./analyze.mjs";
import "./style.css";
const names = ["Sunset Drive", "Violet Bay", "Blue Hour", "Red Canyon"];
const time = (f) =>
  Math.floor(f / 1800)
    .toString()
    .padStart(2, "0") +
  ":" +
  (Math.floor(f / 30) % 60).toString().padStart(2, "0") +
  "." +
  Math.floor(((f % 30) / 30) * 100)
    .toString()
    .padStart(2, "0");
const asset = async (path, name) => {
  const r = await fetch("/demo/" + path);
  if (!r.ok) throw Error("Demo tidak ditemukan.");
  const b = await r.blob();
  return new File([b], name, { type: b.type });
};
const headers = { "X-Cutloom": "1" };
const seconds = (f) => (f / fps).toFixed(2) + "s";
function Options({ choices, value, set }) {
  return (
    <div className="options">
      {choices.map((x) => (
        <button
          key={x}
          className={value === x ? "active" : ""}
          onClick={() => set(x)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
function App() {
  const [sources, setSources] = useState([]),
    [clips, setClips] = useState([]),
    [selected, select] = useState(0),
    [music, setMusic] = useState(null),
    [format, setFormat] = useState("16:9"),
    [effect, setEffect] = useState("Fade blur"),
    [pace, setPace] = useState("Normal"),
    [sound, setSound] = useState(false),
    [volume, setVolume] = useState(0.55),
    [demo, setDemo] = useState(true),
    [busy, setBusy] = useState("Memuat demo…"),
    [message, setMessage] = useState(""),
    [vision, setVision] = useState(null),
    [brief, setBrief] = useState(""),
    [frame, setFrame] = useState(0),
    [history, setHistory] = useState([]);
  const player = useRef(),
    input = useRef(),
    audio = useRef(),
    timer = useRef();
  const [width, height] = formats[format],
    { items, total } = layout(clips, effect),
    clip = clips[selected],
    source = sources[clip?.id];
  const props = useMemo(
    () => ({
      clips: clips.map((c) => ({ ...c, src: sources[c.id].src })),
      music: music?.src,
      volume,
      sound,
      effect,
    }),
    [clips, sources, music, volume, sound, effect],
  );
  const notify = (s) => {
    clearTimeout(timer.current);
    setMessage(s);
    timer.current = setTimeout(() => setMessage(""), 6500);
  };
  const run = async (label, task) => {
    setBusy(label);
    setMessage("");
    player.current?.pause();
    try {
      await task();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy("");
    }
  };
  function track(file) {
    if (file && file.size > 512 * 1024 ** 2)
      return notify("Ukuran maksimal musik 512 MB.");
    if (music) URL.revokeObjectURL(music.src);
    setMusic(file ? { file, src: URL.createObjectURL(file) } : null);
  }
  async function addFiles(files, isDemo = false) {
    const replace = isDemo || demo;
    const list = replace ? [] : [...sources];
    if (!files.length || list.length + files.length > 24)
      throw Error("Maksimal 24 video per proyek.");
    const fresh = [];
    try {
      for (const [i, file] of files.entries()) {
        if (file.size > 512 * 1024 ** 2)
          throw Error("Ukuran maksimal per file 512 MB.");
        setBusy("Menganalisis " + (i + 1) + " / " + files.length + "…");
        fresh.push(await analyze(file, list.length + fresh.length));
      }
      if (isDemo) track(await asset("afterglow.mp3", "Afterglow.mp3"));
      else if (demo) {
        track(null);
        setSound(true);
      }
    } catch (err) {
      fresh.forEach((x) => URL.revokeObjectURL(x.src));
      throw err;
    }
    const start = replace ? [] : clips;
    if (start.length + fresh.length > 48) {
      fresh.forEach((x) => URL.revokeObjectURL(x.src));
      throw Error("Maksimal 48 klip.");
    }
    if (replace) sources.forEach((x) => URL.revokeObjectURL(x.src));
    setHistory([]);
    setDemo(isDemo);
    setSources([...list, ...fresh]);
    setClips([
      ...start,
      ...fresh.map((s) => ({
        id: s.id,
        start: 0,
        length: Math.min(isDemo ? 102 : 150, s.frames),
      })),
    ]);
    select(0);
    player.current?.seekTo(0);
    if (isDemo) {
      setFormat("16:9");
      setEffect("Fade blur");
      setSound(false);
      setVolume(0.55);
      setPace("Normal");
      setBrief("");
    }
  }
  function clearProject() {
    if (
      !confirm(
        "Kosongkan proyek ini? Klip yang belum diekspor akan hilang dari editor.",
      )
    )
      return;
    player.current?.pause();
    sources.forEach((s) => URL.revokeObjectURL(s.src));
    track(null);
    setHistory([]);
    setClips([]);
    setSources([]);
    select(0);
    setSound(true);
    setDemo(false);
    setBrief("");
    setFrame(0);
  }
  const loadDemo = () =>
    run("Memuat demo…", async () =>
      addFiles(
        await Promise.all(names.map((n, i) => asset(i + ".mp4", n + ".mp4"))),
        true,
      ),
    );
  useEffect(() => {
    loadDemo();
    fetch("/config")
      .then((r) => r.json())
      .then((x) => setVision(x.vision))
      .catch(() => {});
  }, []);
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const change = (e) => setFrame(e.detail.frame);
    p.addEventListener("frameupdate", change);
    return () => p.removeEventListener("frameupdate", change);
  }, [Boolean(total)]);
  useEffect(() => {
    if (frame >= total && total) player.current?.seekTo(total - 1);
  }, [total, frame]);
  function open(i, list = clips) {
    select(i);
    player.current?.pause();
    const it = layout(list, effect).items[i];
    if (it)
      requestAnimationFrame(() => player.current?.seekTo(it.from + it.enter));
  }
  function edit(list, index = 0) {
    if (list.length > 48) return notify("Maksimal 48 klip.");
    setHistory((h) => [...h.slice(-19), { clips, selected }]);
    setClips(list);
    open(index, list);
  }
  function undo() {
    const prev = history.at(-1);
    if (prev) {
      setHistory(history.slice(0, -1));
      setClips(prev.clips);
      open(prev.selected, prev.clips);
    }
  }
  function move(step) {
    const result = clips.slice();
    result.splice(selected, 1);
    result.splice(selected + step, 0, clip);
    edit(result, selected + step);
  }
  function trim(key, n) {
    const next = { ...clip, [key]: n };
    next.length = clamp(next.length, 1, source.frames - next.start);
    edit(
      clips.map((c, i) => (i === selected ? next : c)),
      selected,
    );
  }
  function arrange() {
    const candidates = autoEdit(sources, pace);
    if (!brief.trim()) {
      edit(candidates);
      notify(
        candidates.length +
          " potongan dipilih dari " +
          sources.length +
          " video.",
      );
      return;
    }
    run("Menyusun dengan vision…", async () => {
      const images = candidates.map((c) =>
        cover(sources[c.id], c.start + c.length / 2),
      );
      const r = await fetch("/vision", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: brief, images }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      edit(data.order.map((i) => candidates[i]));
    });
  }
  async function render() {
    if (total > 5400) throw Error("Pangkas timeline sampai maksimal 3 menit.");
    const data = new FormData(),
      used = [...new Set(clips.map((c) => c.id))];
    data.append(
      "plan",
      JSON.stringify({
        sources: used.map((id) => ({ frames: sources[id].frames })),
        clips: clips.map((c) => ({ ...c, id: used.indexOf(c.id) })),
        effect,
        format,
        volume,
        sound,
      }),
    );
    used.forEach((id) => data.append("media", sources[id].file));
    if (music) data.append("media", music.file);
    const r = await fetch("/render", { method: "POST", headers, body: data });
    if (!r.ok) throw Error((await r.json()).error);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await r.blob());
    a.download = "Cutloom-" + Date.now() + ".mp4";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    notify("MP4 siap. Cek folder unduhan.");
  }
  const importFiles = (files) =>
    run("Membaca video…", () => addFiles([...files]));
  return (
    <div
      className="app"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy) importFiles(e.dataTransfer.files);
      }}
    >
      <input
        hidden
        ref={input}
        type="file"
        multiple
        accept="video/mp4,video/webm"
        onChange={(e) => {
          const files = [...e.target.files];
          e.target.value = "";
          if (files.length) importFiles(files);
        }}
      />
      <input
        hidden
        ref={audio}
        type="file"
        accept=".mp3,.wav"
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = "";
          if (file) track(file);
        }}
      />
      <header>
        <div className="brand">
          <span className="mark">
            <i />
            <i />
            <i />
          </span>
          Cutloom
        </div>
        <span className="slash">/</span>
        <span className="project">{demo ? "Afterglow" : "Montase baru"}</span>
        {demo && <span className="tag">DEMO</span>}
        <div className="spacer" />
        <button
          className="ghost demo"
          title="Proyek baru"
          disabled={!!busy}
          onClick={clearProject}
        >
          <FilePlus2 />
          Baru
        </button>
        <button
          className="ghost demo"
          title="Muat ulang demo"
          disabled={!!busy}
          onClick={() => {
            if (demo || confirm("Ganti proyek saat ini dengan demo?"))
              loadDemo();
          }}
        >
          <RotateCcw />
          Demo
        </button>
        <button
          className="primary"
          disabled={!!busy || !total}
          onClick={() => run("Merender MP4…", render)}
        >
          <Download />
          Ekspor MP4
        </button>
      </header>
      <fieldset disabled={!!busy}>
        <main>
          <aside className="media">
            <h3>
              <FolderOpen />
              Media
              <span className="spacer" />
              <small>{sources.length} FILE</small>
            </h3>
            <button className="import" onClick={() => input.current.click()}>
              <Upload />
              Impor video
            </button>
            <p className="help">
              {demo
                ? "Impor pertama mengganti demo."
                : "Seret MP4 atau WebM ke editor."}
            </p>
            <div className="gallery">
              {sources.map((s) => (
                <button
                  key={s.id}
                  className="asset"
                  title={"Tambahkan " + s.name}
                  onClick={() =>
                    edit(
                      [
                        ...clips,
                        { id: s.id, start: 0, length: Math.min(150, s.frames) },
                      ],
                      clips.length,
                    )
                  }
                >
                  <div className="thumb">
                    <img src={s.samples[0].thumb} />
                    <span>{seconds(s.frames)}</span>
                    <b>
                      <Plus size={14} />
                    </b>
                  </div>
                  <div className="filename">{s.name}</div>
                </button>
              ))}
            </div>
            <h3 className="sub">
              <Music2 />
              Musik
            </h3>
            {music ? (
              <div className="track">
                <AudioLines />
                <span className="filename">{music.file.name}</span>
                <div className="spacer" />
                <button
                  title="Ganti musik"
                  onClick={() => audio.current.click()}
                >
                  <Replace />
                </button>
                <button title="Hapus musik" onClick={() => track(null)}>
                  <X />
                </button>
              </div>
            ) : (
              <button className="import" onClick={() => audio.current.click()}>
                <Plus />
                Tambah musik
              </button>
            )}
            {music && (
              <label>
                Volume{" "}
                <input
                  aria-label="Volume musik"
                  type="range"
                  value={volume}
                  min="0"
                  max="1"
                  step=".01"
                  onChange={(e) => setVolume(+e.target.value)}
                />
                <small>{Math.round(volume * 100)}%</small>
              </label>
            )}
            <button className="sound" onClick={() => setSound(!sound)}>
              {sound ? <Volume2 /> : <VolumeX />}Audio video
              <div className="spacer" />
              <span className={sound ? "on" : ""} />
            </button>
          </aside>
          <section className="preview">
            <h3>
              <MonitorPlay />
              Pratinjau
              <span className="spacer" />
              <small>
                {width} × {height} &nbsp;·&nbsp; 30 FPS
              </small>
            </h3>
            <div className="screen">
              {total ? (
                <Player
                  ref={player}
                  component={Montage}
                  inputProps={props}
                  durationInFrames={total}
                  compositionWidth={width}
                  compositionHeight={height}
                  fps={fps}
                  controls
                  loop
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <button onClick={() => input.current.click()}>
                  <Film />
                  Pilih video
                </button>
              )}
            </div>
            <div className="readout">
              <span>
                <i /> {clips.length} klip
              </span>
              <small>
                {time(frame)} <em>/</em> {time(total)}
              </small>
              <button
                title="Urungkan potongan"
                disabled={!history.length}
                onClick={undo}
              >
                <Undo2 />
                Urungkan
              </button>
            </div>
          </section>
          <aside className="tools">
            <h3>
              <SlidersHorizontal />
              Pengaturan
            </h3>
            <h4>Rasio video</h4>
            <Options
              choices={Object.keys(formats)}
              value={format}
              set={setFormat}
            />
            <h4>Transisi</h4>
            <Options
              choices={Object.keys(transitions)}
              value={effect}
              set={setEffect}
            />
            <h3 className="sub">
              <Sparkles />
              Auto Cut
              <span className="spacer" />
              <small className="green">{brief ? "VISION" : "LOKAL"}</small>
            </h3>
            <p className="explain">
              Pilih cuplikan dari warna dan gerakan, lalu susun sesuai tempo.
            </p>
            <Options
              choices={["Santai", "Normal", "Cepat"]}
              value={pace}
              set={setPace}
            />
            {vision && (
              <>
                <textarea
                  maxLength={500}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Arahan opsional, misalnya buka dengan laut lalu kota…"
                />
                {brief.trim() && (
                  <p className="help">
                    Saat dijalankan, arahan dan cuplikan gambar dikirim ke{" "}
                    {vision}.
                  </p>
                )}
              </>
            )}
            <button
              className="primary full"
              disabled={!sources.length}
              onClick={arrange}
            >
              <Sparkles />
              Susun otomatis
            </button>
            {clip && (
              <>
                <h3 className="sub">
                  <Scissors />
                  Potong klip{" "}
                  <small>{String(selected + 1).padStart(2, "0")}</small>
                </h3>
                <label>
                  Mulai
                  <input
                    aria-label="Mulai"
                    type="range"
                    min="0"
                    max={source.frames - 1}
                    value={clip.start}
                    onChange={(e) => trim("start", +e.target.value)}
                  />
                  <small>{seconds(clip.start)}</small>
                </label>
                <label>
                  Durasi
                  <input
                    aria-label="Durasi"
                    type="range"
                    min="1"
                    max={source.frames - clip.start}
                    value={clip.length}
                    onChange={(e) => trim("length", +e.target.value)}
                  />
                  <small>{seconds(clip.length)}</small>
                </label>
              </>
            )}
          </aside>
        </main>
        <section className="timeline">
          <h3>
            <Layers />
            Timeline <small>{time(total)}</small>
            <div className="spacer" />
            <button
              title="Geser kiri"
              disabled={selected === 0}
              onClick={() => move(-1)}
            >
              <ArrowLeft />
            </button>
            <button
              title="Geser kanan"
              disabled={selected >= clips.length - 1}
              onClick={() => move(1)}
            >
              <ArrowRight />
            </button>
            <button
              title="Hapus klip"
              disabled={clips.length <= 1}
              onClick={() =>
                edit(
                  clips.filter((_, i) => i !== selected),
                  Math.max(0, selected - 1),
                )
              }
            >
              <Trash2 />
            </button>
          </h3>
          {total > 0 && (
            <div className="scroll">
              <div
                className="strip"
                style={{ minWidth: Math.max(510, clips.length * 106) }}
              >
                <div
                  className="ruler"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    player.current?.seekTo(
                      clamp(
                        Math.floor(((e.clientX - r.left) / r.width) * total),
                        0,
                        total - 1,
                      ),
                    );
                  }}
                >
                  {Array.from({ length: 9 }, (_, i) => (
                    <span key={i}>{((i * total) / 240).toFixed(1)}s</span>
                  ))}
                </div>
                <div className="clips">
                  {items.map((c, i) => {
                    const s = sources[c.id],
                      start = c.from + c.enter / 2,
                      len = c.length - (c.enter + c.exit) / 2;
                    return (
                      <button
                        title={s.name}
                        key={i}
                        className={i === selected ? "chosen" : ""}
                        style={{
                          left: (start / total) * 100 + "%",
                          width: (len / total) * 100 + "%",
                          backgroundImage:
                            "url(" + cover(s, c.start + c.length / 2) + ")",
                        }}
                        onClick={() => open(i)}
                      >
                        <span>
                          {i + 1} &nbsp;{s.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {music && (
                  <div className="wave">
                    <Music2 />
                    {music.file.name}
                    <div />
                  </div>
                )}
                <div
                  className="cursor"
                  style={{ left: (frame / total) * 100 + "%" }}
                />
              </div>
            </div>
          )}
        </section>
      </fieldset>
      {busy && (
        <div className="overlay">
          <div>
            <LoaderCircle />
            {busy}
          </div>
        </div>
      )}
      {message && (
        <button className="toast" onClick={() => setMessage("")}>
          {message}
          <X />
        </button>
      )}
    </div>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
