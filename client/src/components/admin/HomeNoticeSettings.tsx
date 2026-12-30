import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Save } from "lucide-react";
import { HomeNoticeDialog } from "@/components/HomeNoticeDialog";
import { Switch } from "@/components/ui/switch";
import { optimizeHomeNoticeImage } from "@/lib/homeNoticeImage";
import { trpc } from "@/lib/trpc";
import {
  HOME_NOTICE_FIELDS,
  HOME_NOTICE_MAX_SLIDES,
  normalizeHomeNoticeLink,
  type HomeNoticeSlide,
} from "@shared/homeNotice";

type DraftSlide = HomeNoticeSlide & { id: number; imagePath: string | null; localImage?: string };
type Draft = { enabled: boolean; revision: number; slides: DraftSlide[] };
type Message = { kind: "success" | "error" | "conflict"; text: string };

const fieldClass = "mt-2 block w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2.5 text-sm font-body leading-relaxed tracking-normal disabled:bg-[oklch(0.96_0_0)] aria-invalid:border-red-700";

export function HomeNoticeSettings() {
  const utils = trpc.useUtils();
  const query = trpc.siteSettings.adminHomeNotice.useQuery(undefined, { refetchOnWindowFocus: false });
  const publish = trpc.siteSettings.updateHomeNotice.useMutation();
  const upload = trpc.siteSettings.uploadHomeNoticeImage.useMutation();
  const id = useRef(0);
  const previewButton = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, setSelected] = useState(0);
  const [saving, setSaving] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState<Message>();
  const [conflicted, setConflicted] = useState(false);

  useEffect(() => {
    if (!query.data) return;
    const slides = query.data.slides.map((slide, index) => ({ ...slide, id: index + 1 }));
    id.current = Math.max(id.current, slides.length);
    setDraft(current => current ?? { enabled: query.data.enabled, revision: query.data.revision, slides });
  }, [query.data]);

  const active = draft?.slides[selected];
  const allowedHosts = query.data?.allowedHosts ?? [];
  const busy = saving || preparing;

  function edit(next: Partial<DraftSlide>) {
    setDraft(current => current && ({
      ...current,
      slides: current.slides.map(slide => slide.id === active?.id ? { ...slide, ...next } : slide),
    }));
    setMessage(current => current?.kind === "conflict" ? current : undefined);
  }

  function updateSlides(slides: DraftSlide[], index: number) {
    setDraft(current => current && ({ ...current, slides }));
    setSelected(index);
    setMessage(current => current?.kind === "conflict" ? current : undefined);
  }

  function add(copy?: DraftSlide) {
    if (!draft || draft.slides.length >= HOME_NOTICE_MAX_SLIDES) return;
    const blank = { imageUrl: null, imagePath: null, title: "", content: "", buttonText: "", buttonHref: "" };
    updateSlides([...draft.slides, { ...(copy ?? blank), id: ++id.current }], draft.slides.length);
  }

  function move(index: number, offset: number) {
    if (!draft) return;
    const slides = [...draft.slides];
    [slides[index], slides[index + offset]] = [slides[index + offset], slides[index]];
    updateSlides(slides, slides.findIndex(slide => slide.id === active?.id));
  }

  function remove(index: number) {
    if (!draft) return;
    const slides = draft.slides.filter((_, i) => i !== index);
    const same = slides.findIndex(slide => slide.id === active?.id);
    updateSlides(slides, same >= 0 ? same : Math.max(0, Math.min(index, slides.length - 1)));
  }

  async function selectImage(file: File) {
    setPreparing(true);
    try {
      const localImage = await optimizeHomeNoticeImage(file);
      edit({ localImage, imagePath: null, imageUrl: null });
    } catch (error) {
      const text = error instanceof Error && error.name !== "EncodingError" ? error.message : "圖片讀取失敗，請重新選檔";
      setMessage({ kind: "error", text });
    } finally {
      setPreparing(false);
    }
  }

  function validate(checkEnabled: boolean) {
    if (!draft) return false;
    if (checkEnabled && draft.enabled && !draft.slides.length) {
      setMessage({ kind: "error", text: "啟用前請至少新增一組通知" });
      return false;
    }
    for (let index = 0; index < draft.slides.length; index++) {
      const slide = draft.slides[index];
      let issue: string | undefined;
      if (!(slide.localImage || slide.imageUrl || slide.title.trim() || slide.content.trim() || slide.buttonText.trim())) {
        issue = "請填寫內容或選擇圖片";
      } else if (normalizeHomeNoticeLink(slide.buttonHref, allowedHosts) === null) {
        issue = "通知連結須指向本站頁面";
      }
      if (issue) {
        setSelected(index);
        setMessage({ kind: "error", text: `第 ${index + 1} 組${issue}` });
        return false;
      }
    }
    return true;
  }

  async function save() {
    if (!draft || conflicted || !validate(true)) return;
    setSaving(true);
    setMessage(undefined);
    const uploaded = new Map<string, string>();
    try {
      const slides = [];
      for (const { id: slideId, localImage, imagePath, title, content, buttonText, buttonHref } of draft.slides) {
        let path = imagePath;
        if (localImage && !path) {
          path = uploaded.get(localImage) ?? null;
          if (!path) {
            const [header, dataBase64] = localImage.split(",", 2);
            const contentType = header.slice(5, -7) as "image/webp" | "image/png" | "image/jpeg";
            const result = await upload.mutateAsync({ contentType, dataBase64 });
            path = result.imagePath;
            uploaded.set(localImage, path);
          }
          const uploadedPath = path;
          setDraft(current => current && ({
            ...current,
            slides: current.slides.map(slide => slide.id === slideId ? { ...slide, imagePath: uploadedPath } : slide),
          }));
        }
        slides.push({ imagePath: path, title, content, buttonText, buttonHref });
      }
      const saved = await publish.mutateAsync({ enabled: draft.enabled, revision: draft.revision, slides });
      setDraft({ ...saved, slides: saved.slides.map((slide, index) => ({ ...slide, id: draft.slides[index].id })) });
      utils.siteSettings.adminHomeNotice.setData(undefined, saved);
      void utils.siteSettings.homeNotice.invalidate();
      setMessage({ kind: "success", text: "首頁通知設定已儲存。" });
    } catch (error) {
      const conflict = (error as { data?: { code?: string } })?.data?.code === "CONFLICT";
      setConflicted(conflict);
      setMessage({
        kind: conflict ? "conflict" : "error",
        text: error instanceof Error ? error.message : "首頁通知設定儲存失敗",
      });
    } finally {
      setSaving(false);
    }
  }

  async function loadLatest() {
    const result = await query.refetch();
    if (result.isSuccess) {
      setDraft({ ...result.data, slides: result.data.slides.map(slide => ({ ...slide, id: ++id.current })) });
      setSelected(0);
      setConflicted(false);
      setMessage(undefined);
    } else {
      setMessage({ kind: "conflict", text: "無法載入最新設定，你的草稿已保留。" });
    }
  }

  return (
    <section className="home-notice-settings w-full max-w-[720px] border border-[oklch(0.93_0_0)] bg-white p-5 text-[13px] font-body text-[oklch(0.12_0_0)]" aria-labelledby="home-notice-settings-title">
      <h2 className="mb-4 text-base font-medium" id="home-notice-settings-title">首頁通知彈窗</h2>
      {!draft ? (
        query.isError ? (
          <div role="alert" className="space-y-2">
            <p>無法載入首頁通知設定。{query.error.message}</p>
            <button type="button" onClick={() => void query.refetch()}>重新載入</button>
          </div>
        ) : <p role="status">載入中…</p>
      ) : (
        <form onSubmit={event => { event.preventDefault(); void save(); }}>
          <fieldset disabled={busy || query.isFetching}>
            <label className="inline-flex items-center gap-2 text-xs text-[oklch(0.35_0_0)]">
              <Switch checked={draft.enabled} onCheckedChange={enabled => {
                setDraft({ ...draft, enabled });
                setMessage(current => current?.kind === "conflict" ? current : undefined);
              }} />
              啟用首頁通知彈窗
            </label>
            <p className="home-notice-help">儲存並啟用後，同一個瀏覽器分頁只會看到同一版本的通知一次。</p>

            <div className="home-notice-groups">
              <p className="home-notice-label">通知組別（{draft.slides.length}／{HOME_NOTICE_MAX_SLIDES}）</p>
              <div className="home-notice-actions">
                <button type="button" disabled={!active || draft.slides.length === HOME_NOTICE_MAX_SLIDES} onClick={() => add(active)}>複製選取組</button>
                <button type="button" disabled={draft.slides.length === HOME_NOTICE_MAX_SLIDES} onClick={() => add()}>新增一組通知</button>
              </div>
            </div>
            <ul className="home-notice-group-list">
              {draft.slides.map((slide, index) => (
                <li key={slide.id}>
                  <button type="button" aria-pressed={index === selected} className="home-notice-group" onClick={() => setSelected(index)}>
                    {(slide.localImage || slide.imageUrl) && <img src={slide.localImage || slide.imageUrl || undefined} alt="" />}
                    <span>第 {index + 1} 組 · {slide.title.trim() || "未設定標題"}</span>
                  </button>
                  <button type="button" className="home-notice-order" aria-label={`上移第 ${index + 1} 組`} disabled={!index} onClick={() => move(index, -1)}><ArrowUp size={14} /></button>
                  <button type="button" className="home-notice-order" aria-label={`下移第 ${index + 1} 組`} disabled={index === draft.slides.length - 1} onClick={() => move(index, 1)}><ArrowDown size={14} /></button>
                  <button type="button" className="home-notice-remove" aria-label={`刪除第 ${index + 1} 組`} onClick={() => remove(index)}>刪除</button>
                </li>
              ))}
            </ul>

            {active && (
              <fieldset className="home-notice-fields" key={active.id}>
                <legend>編輯第 {selected + 1} 組</legend>
                <div>
                  <label className="home-notice-label">
                    通知圖片（選填）
                    <input
                      className={`home-notice-file ${fieldClass}`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={event => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void selectImage(file);
                      }}
                    />
                  </label>
                  <p className="home-notice-help">每組一張 JPG、PNG 或 WebP，原圖上限 5 MB。重新選檔可替換圖片。</p>
                  {(active.localImage || active.imageUrl) && (
                    <div className="home-notice-thumbnail">
                      <img src={active.localImage || active.imageUrl || undefined} alt="通知圖片縮圖" />
                      <button type="button" onClick={() => edit({ imagePath: null, imageUrl: null, localImage: undefined })}>移除圖片</button>
                    </div>
                  )}
                </div>
                {Object.entries(HOME_NOTICE_FIELDS).map(([name, { label, max }]) => {
                  const key = name as keyof typeof HOME_NOTICE_FIELDS;
                  const invalid = key === "buttonHref" && normalizeHomeNoticeLink(active.buttonHref, allowedHosts) === null;
                  const props = {
                    className: fieldClass,
                    value: active[key],
                    maxLength: max,
                    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit({ [key]: event.target.value }),
                  };
                  return (
                    <div key={key}>
                      <label className="home-notice-label">
                        {label}（選填）
                        {key === "content" ? <textarea rows={4} {...props} /> : <input {...props} aria-invalid={invalid || undefined} />}
                      </label>
                      {key === "buttonHref" && <p className="home-notice-help">可填本站完整網址或以「/」開頭的站內路徑。留空時，按鈕或可點擊的圖片會前往商品列表。</p>}
                      {invalid && <p className="home-notice-error">請輸入有效的本站頁面連結。</p>}
                    </div>
                  );
                })}
              </fieldset>
            )}

            <div className="home-notice-actions home-notice-submit">
              <button
                type="submit"
                className="home-notice-primary inline-flex items-center gap-2 bg-[oklch(0.15_0_0)] px-5 py-2 text-xs font-body text-white hover:bg-[oklch(0.25_0_0)] disabled:opacity-50"
                disabled={conflicted}
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "儲存中…" : "儲存首頁通知設定"}
              </button>
              <button ref={previewButton} type="button" disabled={!draft.slides.length} onClick={() => {
                if (validate(false)) setPreview(true);
              }}>預覽首頁通知</button>
            </div>
          </fieldset>

          {preparing && <p className="home-notice-help mt-3" role="status">正在處理圖片…</p>}
          {message && (
            <div className="mt-3 space-y-2">
              <p role={message.kind === "success" ? "status" : "alert"} className={message.kind === "success" ? "text-green-700" : "home-notice-error"}>{message.text}</p>
            </div>
          )}
          {conflicted && (
            <button className="mt-2" type="button" disabled={query.isFetching} onClick={() => void loadLatest()}>捨棄草稿並載入最新設定</button>
          )}
        </form>
      )}
      {preview && draft && (
        <HomeNoticeDialog
          slides={draft.slides.map(slide => ({
            imageUrl: slide.localImage || slide.imageUrl,
            title: slide.title.trim(),
            content: slide.content.trim(),
            buttonText: slide.buttonText.trim(),
            buttonHref: normalizeHomeNoticeLink(slide.buttonHref, allowedHosts) ?? "",
          }))}
          initialIndex={selected}
          preview
          returnFocus={previewButton}
          onClose={() => setPreview(false)}
        />
      )}
    </section>
  );
}
