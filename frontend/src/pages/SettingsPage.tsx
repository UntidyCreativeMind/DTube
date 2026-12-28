import { ChevronUp, Folder, FolderPlus, X } from "lucide-react";
import { ChangeEvent, ReactNode, useEffect, useState } from "react";
import { AbsLibrary, api, PlexLibrary, Settings } from "../api";
import OptionsFields from "../components/OptionsFields";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-muted">{label}</span>
      {children}
    </label>
  );
}

function FolderPicker({ start, onPick, onClose }: { start: string; onPick: (path: string) => void; onClose: () => void }) {
  const [dir, setDir] = useState<{ path: string; parent: string | null; folders: string[] } | null>(null);
  const [error, setError] = useState("");

  const open = (path: string) =>
    api(`/fs?path=${encodeURIComponent(path)}`).then((d) => { setDir(d); setError(""); }).catch((e) => setError(e.message));

  useEffect(() => {
    open(start);
  }, []);

  const create = async () => {
    const name = prompt("New folder name");
    if (!name || !dir) return;
    try {
      const { path } = await api("/fs/mkdir", "POST", { path: dir.path, name });
      open(path);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl border border-line bg-panel">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <p className="min-w-0 flex-1 truncate font-mono text-sm">{dir?.path}</p>
          <button onClick={onClose} aria-label="Close" className="text-muted hover:text-white"><X size={18} /></button>
        </div>
        <ul className="flex-1 overflow-y-auto p-2 text-sm">
          {dir?.parent && (
            <li>
              <button className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-muted hover:bg-raised" onClick={() => open(dir.parent!)}>
                <ChevronUp size={16} /> Up one level
              </button>
            </li>
          )}
          {dir?.folders.map((name) => (
            <li key={name}>
              <button className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-raised" onClick={() => open(`${dir.path}/${name}`)}>
                <Folder size={16} className="shrink-0 text-muted" /> <span className="truncate">{name}</span>
              </button>
            </li>
          ))}
        </ul>
        {error && <p className="px-4 pb-2 text-sm text-accent-strong">{error}</p>}
        <div className="flex justify-between gap-2 border-t border-line px-4 py-3">
          <button className="btn" onClick={create}><FolderPlus size={15} /> New folder</button>
          <button className="btn btn-primary" onClick={() => dir && onPick(dir.path)} disabled={!dir}>Use this folder</button>
        </div>
      </div>
    </div>
  );
}

const FOLDERS = [
  ["temp_dir", "Temporary downloads"],
  ["tv_dir", "TV shows library"],
  ["movie_dir", "Movies library"],
  ["music_dir", "Audio library"],
  ["podcast_dir", "Podcasts root folder"],
  ["audiobook_dir", "Audiobooks root folder"],
] as const;

const FOLDER_LAYOUTS: Partial<Record<(typeof FOLDERS)[number][0], string>> = {
  podcast_dir: "Each podcast gets its own folder here: Podcast Name/episodes.",
  audiobook_dir: "Books are saved here as Author/Book Title/tracks.",
};

const PLEX_SIGN_IN_ATTEMPTS = 450;

export default function SettingsPage() {
  const [form, setForm] = useState<Settings | null>(null);
  const [libraries, setLibraries] = useState<PlexLibrary[]>([]);
  const [picking, setPicking] = useState<(typeof FOLDERS)[number][0] | null>(null);
  const [status, setStatus] = useState("");
  const [plexStatus, setPlexStatus] = useState("");
  const [absLibraries, setAbsLibraries] = useState<AbsLibrary[]>([]);
  const [absToken, setAbsToken] = useState("");
  const [absStatus, setAbsStatus] = useState("");
  const [cookies, setCookies] = useState(false);
  const [cookieStatus, setCookieStatus] = useState("");
  const [system, setSystem] = useState<{ ytdlp: string; media_free_gb: number | null; media_total_gb: number | null } | null>(null);
  const [updating, setUpdating] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState("");

  useEffect(() => {
    api<Settings>("/settings").then(setForm);
    api("/cookies").then((c) => setCookies(c.present));
    api("/system").then(setSystem);
  }, []);

  const connectPlex = async (url: string, plexToken: string) => {
    setPlexStatus("Connecting…");
    try {
      const found = await api<PlexLibrary[]>("/plex/libraries", "POST", { url, token: plexToken });
      setLibraries(found);
      setPlexStatus(`Connected. Found ${found.length} ${found.length === 1 ? "library" : "libraries"}.`);
    } catch (err) {
      setPlexStatus((err as Error).message);
    }
  };

  const hasPlex = !!form?.plex_token_set && !!form.plex_url;
  useEffect(() => {
    if (hasPlex) connectPlex(form!.plex_url, "");
  }, [hasPlex]);

  const connectAbs = async (url: string, token: string) => {
    setAbsStatus("Connecting…");
    try {
      const found = await api<AbsLibrary[]>("/audiobookshelf/libraries", "POST", { url, token });
      setAbsLibraries(found);
      setAbsStatus(`Connected. Found ${found.length} ${found.length === 1 ? "library" : "libraries"}.`);
    } catch (err) {
      setAbsStatus((err as Error).message);
    }
  };

  const hasAbs = !!form?.abs_token_set && !!form.abs_url;
  useEffect(() => {
    if (hasAbs) connectAbs(form!.abs_url, "");
  }, [hasAbs]);

  if (!form) return null;

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setForm({ ...form, [key]: value });
  const number = (key: keyof Settings) => (e: ChangeEvent<HTMLInputElement>) => set(key, Number(e.target.value) as never);

  const save = async () => {
    setStatus("Saving…");
    const { plex_token_set: _plex, abs_token_set: _abs, ...values } = form;
    try {
      const { restarting, ...saved } = await api("/settings", "PUT", absToken ? { ...values, abs_token: absToken } : values);
      setForm(saved);
      setAbsToken("");
      setStatus(restarting ? "Saved. DTube is restarting to apply the new file owner." : "Saved.");
    } catch (err) {
      setStatus((err as Error).message);
    }
  };

  const signInWithPlex = async () => {
    // Opened before any waiting, or the browser treats it as an unwanted pop-up.
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      setPlexStatus("Allow pop-ups for this page, then try again.");
      return;
    }
    tab.opener = null;
    setPlexStatus("Waiting for you to sign in to Plex…");
    try {
      const { id, auth_url } = await api("/plex/pin", "POST");
      tab.location.href = auth_url;
      for (let attempt = 0; attempt < PLEX_SIGN_IN_ATTEMPTS; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const { signed_in, expired } = await api(`/plex/pin/${id}`);
        if (signed_in) {
          tab.close();
          setForm((current) => current && { ...current, plex_token_set: true });
          connectPlex(form.plex_url, "");
          return;
        }
        if (expired) break;
        if (tab.closed) {
          setPlexStatus("Plex sign-in was cancelled.");
          return;
        }
      }
      setPlexStatus("Plex sign-in timed out. Try again.");
    } catch (err) {
      tab.close();
      setPlexStatus((err as Error).message);
    }
  };

  const uploadCookies = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      await api("/cookies", "POST", { content: await file.text() });
      setCookies(true);
      setCookieStatus("Cookies saved.");
    } catch (err) {
      setCookieStatus((err as Error).message);
    }
  };

  const removeCookies = () => api("/cookies", "DELETE").then(() => { setCookies(false); setCookieStatus("Cookies removed."); });

  const updateYtdlp = async () => {
    setUpdating(true);
    try {
      const { ytdlp } = await api("/system/update-ytdlp", "POST");
      setSystem(system && { ...system, ytdlp });
    } catch (err) {
      setStatus((err as Error).message);
    }
    setUpdating(false);
  };

  const changePassword = async () => {
    try {
      await api("/auth/password", "POST", { password });
      setPassword("");
      setPasswordStatus("Password changed.");
    } catch (err) {
      setPasswordStatus((err as Error).message);
    }
  };

  const showLibraries = libraries.filter((l) => l.type === "show");
  const movieLibraries = libraries.filter((l) => l.type === "movie");
  const musicLibraries = libraries.filter((l) => l.type === "artist");
  const absLibraryLabel = (l: AbsLibrary) => `${l.name}${l.folders.length ? ` (${l.folders.join(", ")})` : ""}`;

  return (
    <div className="space-y-4 pb-20">
      <h1 className="text-xl font-semibold">Settings</h1>

      <Section title="Folders" hint="Keep these on the same disk for instant moves.">
        {FOLDERS.map(([key, label]) => (
          <Field key={key} label={label}>
            <div className="flex gap-2">
              <input className="field font-mono text-sm" value={form[key]} readOnly placeholder="Not set" onClick={() => setPicking(key)} />
              <button className="btn shrink-0" type="button" onClick={() => setPicking(key)}>Browse</button>
            </div>
            {FOLDER_LAYOUTS[key] && <p className="mt-1 text-xs text-muted">{FOLDER_LAYOUTS[key]}</p>}
          </Field>
        ))}
        <div className="grid grid-cols-2 gap-3">
          <Field label="File owner user ID">
            <input className="field" type="number" min={0} value={form.file_uid} onChange={number("file_uid")} />
          </Field>
          <Field label="File owner group ID">
            <input className="field" type="number" min={0} value={form.file_gid} onChange={number("file_gid")} />
          </Field>
        </div>
        <p className="text-xs text-muted">Plex must be able to read files owned by this user. Changing it restarts DTube.</p>
      </Section>

      <Section title="Plex" hint="Use separate TV and movie libraries with the Plex NFO Series and Plex NFO Movie agents.">
        <Field label="Server address">
          <input className="field" placeholder="http://192.168.1.10:32400" value={form.plex_url} onChange={(e) => set("plex_url", e.target.value)} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <button className={form.plex_token_set ? "btn" : "btn btn-primary"} type="button" onClick={signInWithPlex}>
            {form.plex_token_set ? "Sign in again" : "Sign in with Plex"}
          </button>
          <button className="btn" type="button" disabled={!form.plex_token_set} onClick={() => connectPlex(form.plex_url, "")}>Test connection</button>
          <span className="text-sm text-muted">{plexStatus}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="TV library">
            <select className="field" value={form.plex_tv_section} onChange={(e) => set("plex_tv_section", e.target.value)}>
              <option value="">Not set</option>
              {showLibraries.map((l) => <option key={l.id} value={l.id}>{l.title} ({l.agent})</option>)}
            </select>
          </Field>
          <Field label="Movie library">
            <select className="field" value={form.plex_movie_section} onChange={(e) => set("plex_movie_section", e.target.value)}>
              <option value="">Not set</option>
              {movieLibraries.map((l) => <option key={l.id} value={l.id}>{l.title} ({l.agent})</option>)}
            </select>
          </Field>
          <Field label="Music library (optional)">
            <select className="field" value={form.plex_music_section} onChange={(e) => set("plex_music_section", e.target.value)}>
              <option value="">Not set</option>
              {musicLibraries.map((l) => <option key={l.id} value={l.id}>{l.title} ({l.agent})</option>)}
            </select>
          </Field>
          <Field label="DTube path prefix (optional)">
            <input className="field" placeholder="/media" value={form.plex_path_from} onChange={(e) => set("plex_path_from", e.target.value)} />
          </Field>
          <Field label="Same folder as Plex sees it (optional)">
            <input className="field" placeholder="/data" value={form.plex_path_to} onChange={(e) => set("plex_path_to", e.target.value)} />
          </Field>
        </div>
      </Section>

      <Section title="Audiobookshelf (optional)"
        hint="Lets Podcast mode add episodes to podcasts you already have, and scans your libraries after downloads.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Server address">
            <input className="field" placeholder="http://192.168.1.10:13378" value={form.abs_url} onChange={(e) => set("abs_url", e.target.value)} />
          </Field>
          <Field label="API key">
            <input className="field" type="password" autoComplete="off" value={absToken}
              placeholder={form.abs_token_set ? "Saved. Enter a new key to replace it." : "Paste an API key"}
              onChange={(e) => setAbsToken(e.target.value)} />
          </Field>
        </div>
        <p className="text-xs text-muted">
          Create the key in Audiobookshelf under Settings, API Keys, for an admin user, because only admins can start a library scan.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" type="button" disabled={!form.abs_url || (!absToken && !form.abs_token_set)}
            onClick={() => connectAbs(form.abs_url, absToken)}>Test connection</button>
          <span className="text-sm text-muted">{absStatus}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Podcast library">
            <select className="field" value={form.abs_podcast_library} onChange={(e) => set("abs_podcast_library", e.target.value)}>
              <option value="">Not set</option>
              {absLibraries.filter((l) => l.media_type === "podcast").map((l) => <option key={l.id} value={l.id}>{absLibraryLabel(l)}</option>)}
            </select>
          </Field>
          <Field label="Audiobook library">
            <select className="field" value={form.abs_book_library} onChange={(e) => set("abs_book_library", e.target.value)}>
              <option value="">Not set</option>
              {absLibraries.filter((l) => l.media_type === "book").map((l) => <option key={l.id} value={l.id}>{absLibraryLabel(l)}</option>)}
            </select>
          </Field>
          <Field label="DTube path prefix (optional)">
            <input className="field" placeholder="/media/nas" value={form.abs_path_from} onChange={(e) => set("abs_path_from", e.target.value)} />
          </Field>
          <Field label="Same folder as Audiobookshelf sees it (optional)">
            <input className="field" placeholder="/data" value={form.abs_path_to} onChange={(e) => set("abs_path_to", e.target.value)} />
          </Field>
        </div>
        <p className="text-xs text-muted">
          Set the Podcasts and Audiobooks root folders above to the same folders as these libraries, as DTube sees them.
          New podcasts and books are made there, and Audiobookshelf picks them up on its next scan. DTube finds your
          existing podcasts by folder name, so the path mapping is only needed if they aren't directly inside the Podcasts root folder.
        </p>
      </Section>

      <Section title="Download defaults" hint="These are selected for you on each new download, and you can change them there.">
        <OptionsFields value={form.default_options}
          onChange={(changes) => set("default_options", { ...form.default_options, ...changes })} />
        <Field label="Keep free (GB)">
          <input className="field" type="number" min={0} value={form.min_free_gb} onChange={number("min_free_gb")} />
        </Field>
        <p className="text-xs text-muted">
          Max available saves as MKV, usually in VP9 or AV1, and files can be several times larger. Some Plex clients will
          transcode these. The other levels prefer H.264 MP4 for direct play.
        </p>
        <p className="text-xs text-muted">
          YouTube's own ad breaks are never in downloads. These levels cut segments creators build into the video, using
          the community-run SponsorBlock database, so very new videos may not have any segments marked yet.
        </p>
      </Section>

      <Section title="yt-dlp" hint={system ? `Version ${system.ytdlp}${system.media_free_gb !== null ? ` · ${system.media_free_gb} GB free of ${system.media_total_gb} GB` : ""}` : undefined}>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.ytdlp_auto_update} onChange={(e) => set("ytdlp_auto_update", e.target.checked)} />
          Update automatically once a day
        </label>
        <button className="btn" type="button" onClick={updateYtdlp} disabled={updating}>{updating ? "Updating…" : "Update now"}</button>
      </Section>

      <Section title="Cookies (optional)" hint="DTube works without these. Use a throwaway Google account, because logged-in downloading can get an account banned.">
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn">
            {cookies ? "Replace cookies.txt" : "Upload cookies.txt"}
            <input type="file" accept=".txt" className="hidden" onChange={uploadCookies} />
          </label>
          {cookies && <button className="btn" type="button" onClick={removeCookies}>Remove</button>}
          <span className="text-sm text-muted">{cookieStatus || (cookies ? "Cookies are in use." : "No cookies set.")}</span>
        </div>
      </Section>

      <Section title="Password">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="field" type="password" placeholder="New password (at least 10 characters)" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn shrink-0" type="button" onClick={changePassword} disabled={password.length < 10}>Change password</button>
        </div>
        {passwordStatus && <p className="text-sm text-muted">{passwordStatus}</p>}
      </Section>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-page/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-end gap-3 px-4 py-3">
          <span className="min-w-0 truncate text-sm text-muted">{status}</span>
          <button className="btn btn-primary shrink-0" onClick={save}>Save settings</button>
        </div>
      </div>

      {picking && (
        <FolderPicker
          start={form[picking]}
          onClose={() => setPicking(null)}
          onPick={(path) => { set(picking, path); setPicking(null); }}
        />
      )}
    </div>
  );
}
