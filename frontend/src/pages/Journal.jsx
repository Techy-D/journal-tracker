import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CloudOff,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import {
  createEntry,
  deleteEntry,
  getEntry,
  listEntries,
  updateEntry,
} from "../services/journalService";
import { ApiError } from "../services/api";

const PAGE_SIZE = 20;

/* ---------- helpers ---------- */

function formatDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatLongDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// Today's date as YYYY-MM-DD in the user's local time zone
// (toISOString() would use UTC and can be off by a day).
function getTodayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// Collapse line breaks and extra spaces so the preview reads as one tidy
// paragraph; line-clamp then trims it to a few lines.
function getPreview(content) {
  return (content ?? "").replace(/\s+/g, " ").trim();
}

function getErrorMessage(err) {
  console.error("Journal request failed:", err);
  return err instanceof ApiError
    ? err.message
    : "Something went wrong. Please try again.";
}

// Re-fetch the list from the start, using as many pages as needed to cover
// at least `minCount` entries, so "Load more" progress isn't lost after an
// edit or delete.
async function fetchEntriesUpTo(minCount) {
  const target = Math.max(PAGE_SIZE, minCount);
  const byId = new Map();
  let offset = 0;
  let more = false;

  while (byId.size < target) {
    const page = await listEntries({ limit: PAGE_SIZE, offset });
    page.forEach((entry) => byId.set(entry.id, entry));
    offset += PAGE_SIZE;
    more = page.length === PAGE_SIZE;
    if (!more) break;
  }
  return { items: Array.from(byId.values()), more };
}

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blush-400 to-lav-500 px-6 py-3 text-sm font-bold text-white shadow-dreamy transition-all hover:-translate-y-0.5 hover:brightness-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-lav-200 bg-white px-6 py-3 text-sm font-bold text-lav-600 transition-all hover:bg-lav-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200 disabled:cursor-not-allowed disabled:opacity-60";

const dangerOutlineButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-blush-200 bg-white px-6 py-3 text-sm font-bold text-blush-500 transition-all hover:bg-blush-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-blush-100 disabled:cursor-not-allowed disabled:opacity-60";

const dangerButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-blush-500 px-6 py-3 text-sm font-bold text-white shadow-soft transition-all hover:brightness-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-blush-100 disabled:cursor-not-allowed disabled:opacity-60";

const inputClass =
  "w-full rounded-2xl border border-lav-200 bg-white px-4 py-3 text-ink placeholder:text-ink-soft/60 focus:border-lav-400 focus:outline-none focus:ring-4 focus:ring-lav-100 disabled:opacity-60";

/* ---------- small presentational pieces ---------- */

function EntryCard({ entry, isNew, onOpen }) {
  const preview = getPreview(entry.content);

  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Open entry: ${entry.title}`}
      onClick={onOpen}
      onKeyDown={handleKeyDown}
      className={`flex h-full cursor-pointer flex-col rounded-2xl border bg-gradient-to-br from-white to-lav-50 p-5 transition-all hover:-translate-y-0.5 hover:shadow-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200 ${
        isNew ? "border-blush-300 ring-4 ring-blush-100" : "border-lav-100"
      }`}
    >
      <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
        <h2 className="min-w-0 break-words font-display text-lg font-semibold leading-snug text-ink">
          {entry.title}
        </h2>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-soft">
          <CalendarDays size={13} />
          {formatDate(entry.entry_date)}
        </span>
      </div>

      {preview ? (
        <p className="mt-3 line-clamp-3 break-words text-sm leading-relaxed text-ink-soft">
          {preview}
        </p>
      ) : (
        <p className="mt-3 text-sm italic text-ink-soft/70">
          No words here yet.
        </p>
      )}
    </article>
  );
}

function LoadingState() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading your entries…</span>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-hidden="true">
        {[0, 1, 2, 3].map((n) => (
          <div
            key={n}
            className="animate-pulse rounded-2xl border border-lav-100 bg-white p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-5 w-3/5 rounded-full bg-lav-100" />
              <div className="h-6 w-24 rounded-full bg-blush-100" />
            </div>
            <div className="mt-4 h-3 w-full rounded-full bg-cream-100" />
            <div className="mt-2 h-3 w-11/12 rounded-full bg-cream-100" />
            <div className="mt-2 h-3 w-2/3 rounded-full bg-cream-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState({ onWrite }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-soft sm:p-10">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-200 to-lav-200 text-white">
        <BookOpen size={26} />
      </div>
      <h2 className="font-display text-2xl font-semibold">
        Your journal is waiting
      </h2>
      <p className="mt-3 text-ink-soft">
        No entries yet. Once you write your first one, it will show up right
        here.
      </p>
      <button
        type="button"
        onClick={onWrite}
        className={`mt-6 ${primaryButtonClass}`}
      >
        + Write your first entry
      </button>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="mx-auto max-w-md rounded-3xl bg-white p-8 text-center shadow-soft sm:p-10"
    >
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blush-100 text-blush-500">
        <CloudOff size={26} />
      </div>
      <h2 className="font-display text-2xl font-semibold">
        We couldn’t load your entries
      </h2>
      <p className="mt-3 text-ink-soft">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className={`mt-6 ${primaryButtonClass}`}
      >
        <RefreshCw size={18} />
        Try again
      </button>
    </div>
  );
}

/* ---------- create-entry form (shared by both "write" buttons) ---------- */

function WriteEntryModal({ onClose, onSaved }) {
  const [title, setTitle] = useState("");
  const [entryDate, setEntryDate] = useState(getTodayISO);
  const [content, setContent] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // A ref (not state) so a fast double-click can't slip past before React
  // re-renders with submitting = true.
  const submittingRef = useRef(false);

  // Close on Escape (unless a save is in flight) and lock page scroll.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !submittingRef.current) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const handleClose = () => {
    if (!submittingRef.current) onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFieldErrors({ title: "Please give your entry a title." });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setFieldErrors({});
    setFormError("");

    try {
      const created = await createEntry({
        title: trimmedTitle,
        content,
        entry_date: entryDate || undefined,
      });
      onSaved(created); // parent closes the form and refreshes the list
    } catch (err) {
      setFormError(getErrorMessage(err));
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors ?? {});
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="write-entry-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-dreamy sm:rounded-3xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-lav-400">
              New page
            </p>
            <h2
              id="write-entry-title"
              className="mt-1 font-display text-2xl font-semibold"
            >
              Write an entry <span className="text-blush-400">✿</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close"
            className="rounded-full p-2 text-ink-soft transition-colors hover:bg-lav-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
          {formError && (
            <p
              role="alert"
              className="rounded-2xl bg-blush-100 px-4 py-3 text-sm font-semibold text-blush-500"
            >
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="entry-title" className="mb-1.5 block text-sm font-bold text-ink">
              Title <span className="text-blush-500">*</span>
            </label>
            <input
              id="entry-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) setFieldErrors((p) => ({ ...p, title: "" }));
              }}
              maxLength={200}
              required
              autoFocus
              disabled={submitting}
              placeholder="What’s this entry about?"
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? "entry-title-error" : undefined}
              className={inputClass}
            />
            {fieldErrors.title && (
              <p id="entry-title-error" className="mt-1.5 text-sm font-semibold text-blush-500">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="entry-date" className="mb-1.5 block text-sm font-bold text-ink">
              Date
            </label>
            <input
              id="entry-date"
              type="date"
              value={entryDate}
              onChange={(e) => {
                setEntryDate(e.target.value);
                if (fieldErrors.entry_date) setFieldErrors((p) => ({ ...p, entry_date: "" }));
              }}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.entry_date)}
              aria-describedby={fieldErrors.entry_date ? "entry-date-error" : undefined}
              className={inputClass}
            />
            {fieldErrors.entry_date && (
              <p id="entry-date-error" className="mt-1.5 text-sm font-semibold text-blush-500">
                {fieldErrors.entry_date}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="entry-content" className="mb-1.5 block text-sm font-bold text-ink">
              Content
            </label>
            <textarea
              id="entry-content"
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (fieldErrors.content) setFieldErrors((p) => ({ ...p, content: "" }));
              }}
              rows={7}
              disabled={submitting}
              placeholder="Write whatever’s on your mind…"
              aria-invalid={Boolean(fieldErrors.content)}
              aria-describedby={fieldErrors.content ? "entry-content-error" : undefined}
              className={`${inputClass} resize-y leading-relaxed`}
            />
            {fieldErrors.content && (
              <p id="entry-content-error" className="mt-1.5 text-sm font-semibold text-blush-500">
                {fieldErrors.content}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={primaryButtonClass}>
              {submitting ? "Saving…" : "Save Entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- edit form (lives inside the detail modal) ---------- */

function EntryEditForm({ entry, onCancel, onSaved, onBusyChange }) {
  const originalDate = (entry.entry_date ?? "").slice(0, 10);

  const [title, setTitle] = useState(entry.title ?? "");
  const [entryDate, setEntryDate] = useState(originalDate);
  const [content, setContent] = useState(entry.content ?? "");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // Only allow saving when something actually changed.
  const dirty =
    title.trim() !== (entry.title ?? "").trim() ||
    entryDate !== originalDate ||
    content !== (entry.content ?? "");

  const clearFieldError = (name) => {
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || !dirty) return;

    const trimmedTitle = title.trim();
    const errors = {};
    if (!trimmedTitle) errors.title = "Please give your entry a title.";
    else if (trimmedTitle.length > 200)
      errors.title = "Please keep the title to 200 characters or fewer.";
    if (!entryDate) errors.entry_date = "Please choose a date.";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    onBusyChange(true);
    setFieldErrors({});
    setFormError("");

    try {
      const updated = await updateEntry(entry.id, {
        title: trimmedTitle,
        content,
        entry_date: entryDate,
      });
      onSaved(
        updated ?? {
          ...entry,
          title: trimmedTitle,
          content,
          entry_date: entryDate,
        }
      );
    } catch (err) {
      setFormError(getErrorMessage(err));
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors ?? {});
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
      {formError && (
        <p
          role="alert"
          className="rounded-2xl bg-blush-100 px-4 py-3 text-sm font-semibold text-blush-500"
        >
          {formError}
        </p>
      )}

      <div>
        <label htmlFor="edit-title" className="mb-1.5 block text-sm font-bold text-ink">
          Title <span className="text-blush-500">*</span>
        </label>
        <input
          id="edit-title"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            clearFieldError("title");
          }}
          maxLength={200}
          required
          autoFocus
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={fieldErrors.title ? "edit-title-error" : undefined}
          className={inputClass}
        />
        {fieldErrors.title && (
          <p id="edit-title-error" className="mt-1.5 text-sm font-semibold text-blush-500">
            {fieldErrors.title}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="edit-date" className="mb-1.5 block text-sm font-bold text-ink">
          Date
        </label>
        <input
          id="edit-date"
          type="date"
          value={entryDate}
          onChange={(e) => {
            setEntryDate(e.target.value);
            clearFieldError("entry_date");
          }}
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.entry_date)}
          aria-describedby={fieldErrors.entry_date ? "edit-date-error" : undefined}
          className={inputClass}
        />
        {fieldErrors.entry_date && (
          <p id="edit-date-error" className="mt-1.5 text-sm font-semibold text-blush-500">
            {fieldErrors.entry_date}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="edit-content" className="mb-1.5 block text-sm font-bold text-ink">
          Content
        </label>
        <textarea
          id="edit-content"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            clearFieldError("content");
          }}
          rows={8}
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.content)}
          aria-describedby={fieldErrors.content ? "edit-content-error" : undefined}
          className={`${inputClass} resize-y leading-relaxed`}
        />
        {fieldErrors.content && (
          <p id="edit-content-error" className="mt-1.5 text-sm font-semibold text-blush-500">
            {fieldErrors.content}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className={secondaryButtonClass}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting || !dirty}
          className={primaryButtonClass}
        >
          {submitting ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

/* ---------- delete confirmation ---------- */

function ConfirmDeleteDialog({ title, deleting, error, onConfirm, onCancel }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !deleting) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        aria-describedby="confirm-delete-desc"
        className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-dreamy sm:p-8"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blush-100 text-blush-500">
          <Trash2 size={22} />
        </div>
        <h2
          id="confirm-delete-title"
          className="font-display text-xl font-semibold"
        >
          Delete this entry?
        </h2>
        <p id="confirm-delete-desc" className="mt-2 break-words text-sm text-ink-soft">
          “{title}” will be permanently removed. This can’t be undone.
        </p>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-2xl bg-blush-100 px-4 py-3 text-sm font-semibold text-blush-500"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className={secondaryButtonClass}
          >
            Keep it
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className={dangerButtonClass}
          >
            {deleting ? "Deleting…" : error ? "Try again" : "Yes, delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- entry detail (open / edit / delete) ---------- */

function EntryDetailModal({ entry: initialEntry, onClose, onUpdated, onDeleted }) {
  const [entry, setEntry] = useState(initialEntry);
  const [mode, setMode] = useState("view"); // "view" | "edit"
  const [busy, setBusy] = useState(false); // an edit is being saved
  const [loadError, setLoadError] = useState("");
  const [savedNote, setSavedNote] = useState(null); // timestamp, null = hidden
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const deletingRef = useRef(false);
  const editedRef = useRef(false);

  // Fetch the latest copy of this entry. The card's data is shown straight
  // away, so a failure here is only worth mentioning if the entry is gone.
  useEffect(() => {
    let isActive = true;

    getEntry(initialEntry.id)
      .then((fresh) => {
        if (isActive && fresh && !editedRef.current) setEntry(fresh);
      })
      .catch((err) => {
        if (!isActive) return;
        console.error("Journal entry refresh failed:", err);
        if (err instanceof ApiError && err.code === "not_found") {
          setLoadError(err.message);
        }
      });

    return () => {
      isActive = false;
    };
  }, [initialEntry.id]);

  // Lock page scroll while open.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // Escape: close the confirmation first, otherwise close the modal (view
  // mode only, so half-written edits aren't thrown away by accident).
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (confirmOpen) {
        if (!deletingRef.current) setConfirmOpen(false);
        return;
      }
      if (mode === "view" && !busy) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen, mode, busy, onClose]);

  // Auto-hide the inline "changes saved" note.
  useEffect(() => {
    if (savedNote === null) return undefined;
    const timer = setTimeout(() => setSavedNote(null), 4000);
    return () => clearTimeout(timer);
  }, [savedNote]);

  const handleClose = () => {
    if (!busy && !deletingRef.current) onClose();
  };

  const handleSaved = (updated) => {
    editedRef.current = true;
    setEntry(updated);
    setMode("view");
    setSavedNote(Date.now());
    onUpdated(updated);
  };

  const openConfirm = () => {
    setDeleteError("");
    setConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError("");

    try {
      await deleteEntry(entry.id);
      onDeleted(entry.id); // parent removes it and closes this modal
    } catch (err) {
      setDeleteError(getErrorMessage(err));
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const hasContent = (entry.content ?? "").trim().length > 0;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && mode === "view") handleClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="entry-detail-title"
          className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-dreamy sm:rounded-3xl sm:p-8"
        >
          {mode === "view" ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-lav-50 px-3 py-1 text-xs font-bold text-lav-600">
                    <CalendarDays size={14} />
                    {formatLongDate(entry.entry_date)}
                  </span>
                  <h2
                    id="entry-detail-title"
                    className="mt-3 break-words font-display text-2xl font-semibold leading-snug sm:text-3xl"
                  >
                    {entry.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close"
                  className="shrink-0 rounded-full p-2 text-ink-soft transition-colors hover:bg-lav-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200"
                >
                  <X size={22} />
                </button>
              </div>

              {savedNote !== null && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-5 rounded-2xl bg-lav-50 px-4 py-3 text-sm font-bold text-lav-600"
                >
                  Your changes have been saved! ✿
                </p>
              )}

              {loadError && (
                <p
                  role="alert"
                  className="mt-5 rounded-2xl bg-blush-100 px-4 py-3 text-sm font-semibold text-blush-500"
                >
                  {loadError}
                </p>
              )}

              <div className="mt-6 border-t border-lav-100 pt-6">
                {hasContent ? (
                  <p className="whitespace-pre-wrap break-words leading-relaxed text-ink">
                    {entry.content}
                  </p>
                ) : (
                  <p className="italic text-ink-soft/70">No words here yet.</p>
                )}
              </div>

              <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={openConfirm}
                  className={dangerOutlineButtonClass}
                >
                  <Trash2 size={16} />
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSavedNote(null);
                    setMode("edit");
                  }}
                  disabled={Boolean(loadError)}
                  className={primaryButtonClass}
                >
                  <Pencil size={16} />
                  Edit
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold uppercase tracking-widest text-lav-400">
                    Editing
                  </p>
                  <h2
                    id="entry-detail-title"
                    className="mt-1 font-display text-2xl font-semibold"
                  >
                    Edit entry <span className="text-blush-400">✿</span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMode("view")}
                  disabled={busy}
                  aria-label="Cancel editing"
                  className="rounded-full p-2 text-ink-soft transition-colors hover:bg-lav-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200 disabled:opacity-50"
                >
                  <X size={20} />
                </button>
              </div>

              <EntryEditForm
                entry={entry}
                onCancel={() => setMode("view")}
                onSaved={handleSaved}
                onBusyChange={setBusy}
              />
            </>
          )}
        </div>
      </div>

      {confirmOpen && (
        <ConfirmDeleteDialog
          title={entry.title}
          deleting={deleting}
          error={deleteError}
          onConfirm={handleDelete}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </>
  );
}

/* ---------- page ---------- */

export default function Journal() {
  const [entries, setEntries] = useState([]);
  const [status, setStatus] = useState("loading"); // "loading" | "success" | "error"
  const [errorMessage, setErrorMessage] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [newEntryId, setNewEntryId] = useState(null);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [toast, setToast] = useState(null); // { id, text } | null

  // Always holds the latest list so async handlers never read a stale copy.
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  // Auto-dismiss the toast after a few seconds. The cleanup also clears the
  // timer if the user navigates away (the page unmounts).
  const toastId = toast?.id ?? null;
  useEffect(() => {
    if (toastId === null) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toastId]);

  const showToast = (text) => setToast({ id: Date.now(), text });

  // Load the first page. Changing reloadKey (the retry button) runs it again.
  useEffect(() => {
    let isActive = true; // ignores results that arrive after unmount / re-run

    listEntries({ limit: PAGE_SIZE, offset: 0 })
      .then((data) => {
        if (!isActive) return;
        setEntries(data);
        setHasMore(data.length === PAGE_SIZE);
        setStatus("success");
      })
      .catch((err) => {
        if (!isActive) return;
        setErrorMessage(getErrorMessage(err));
        setStatus("error");
      });

    return () => {
      isActive = false;
    };
  }, [reloadKey]);

  const handleRetry = () => {
    setStatus("loading");
    setErrorMessage("");
    setReloadKey((key) => key + 1);
  };

  const openForm = () => setFormOpen(true);
  const closeForm = () => setFormOpen(false);
  const closeDetail = () => setSelectedEntry(null);

  // Re-sync the list with the server without losing "Load more" progress.
  // Callers have already patched the list locally, so a failure here is
  // harmless: the screen still shows the right result.
  const refreshList = async (minCount) => {
    try {
      const { items, more } = await fetchEntriesUpTo(minCount);
      setEntries(items);
      setHasMore(more);
    } catch (err) {
      console.error("Journal refresh failed:", err);
    }
  };

  // Called after createEntry() succeeds: close the form, re-fetch the first
  // page so the new entry appears in its correct (newest-first) position.
  // If that refresh fails, fall back to showing the created entry on top.
  const handleSaved = async (created) => {
    setFormOpen(false);
    showToast("Your entry has been saved successfully! ✿");
    setNewEntryId(created?.id ?? null);
    setMoreError("");

    try {
      const data = await listEntries({ limit: PAGE_SIZE, offset: 0 });
      setEntries(data);
      setHasMore(data.length === PAGE_SIZE);
    } catch (err) {
      console.error("Journal refresh failed:", err);
      if (created) {
        setEntries((prev) => [
          created,
          ...prev.filter((entry) => entry.id !== created.id),
        ]);
      }
    }
    setErrorMessage("");
    setStatus("success");
  };

  // Called after updateEntry() succeeds (the detail modal stays open).
  const handleEntryUpdated = (updated) => {
    setEntries((prev) =>
      prev.map((entry) => (entry.id === updated.id ? updated : entry))
    );
    refreshList(entriesRef.current.length);
  };

  // Called after deleteEntry() succeeds.
  const handleEntryDeleted = (id) => {
    setSelectedEntry(null);
    setNewEntryId((current) => (current === id ? null : current));
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
    showToast("Your entry has been deleted.");
    refreshList(Math.max(0, entriesRef.current.length - 1));
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);
    setMoreError("");
    try {
      const next = await listEntries({
        limit: PAGE_SIZE,
        offset: entries.length,
      });
      setEntries((prev) => {
        const seen = new Set(prev.map((entry) => entry.id));
        return [...prev, ...next.filter((entry) => !seen.has(entry.id))];
      });
      setHasMore(next.length === PAGE_SIZE);
    } catch (err) {
      setMoreError(getErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const showCount = status === "success" && entries.length > 0;

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {/* Header */}
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-lav-400">
            Your pages
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
            My Journal <span className="text-blush-400">✿</span>
          </h1>
          <p className="mt-2 text-ink-soft">
            Every little moment you’ve kept, all in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          {showCount && (
            <span className="rounded-full bg-blush-100 px-4 py-1.5 text-sm font-bold text-blush-500">
              {entries.length}
              {hasMore ? "+" : ""} {entries.length === 1 && !hasMore ? "entry" : "entries"}
            </span>
          )}
          <button type="button" onClick={openForm} className={primaryButtonClass}>
            + Write an Entry
          </button>
        </div>
      </section>

      {/* Content */}
      {status === "loading" && <LoadingState />}

      {status === "error" && (
        <ErrorState message={errorMessage} onRetry={handleRetry} />
      )}

      {status === "success" && entries.length === 0 && (
        <EmptyState onWrite={openForm} />
      )}

      {status === "success" && entries.length > 0 && (
        <section className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {entries.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                isNew={entry.id === newEntryId}
                onOpen={() => setSelectedEntry(entry)}
              />
            ))}
          </div>

          {(hasMore || moreError) && (
            <div className="flex flex-col items-center gap-3">
              {moreError && (
                <p role="alert" className="text-sm font-semibold text-blush-500">
                  {moreError}
                </p>
              )}
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-lav-200 bg-white px-6 py-3 text-sm font-bold text-lav-600 shadow-soft transition-all hover:bg-lav-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loadingMore
                  ? "Loading…"
                  : moreError
                    ? "Try again"
                    : "Load more entries"}
              </button>
            </div>
          )}
        </section>
      )}

      {formOpen && <WriteEntryModal onClose={closeForm} onSaved={handleSaved} />}

      {selectedEntry && (
        <EntryDetailModal
          key={selectedEntry.id}
          entry={selectedEntry}
          onClose={closeDetail}
          onUpdated={handleEntryUpdated}
          onDeleted={handleEntryDeleted}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex items-center gap-3 rounded-full border border-lav-200 bg-white py-2.5 pl-5 pr-2.5 text-sm font-bold text-lav-600 shadow-dreamy"
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="rounded-full p-1.5 text-ink-soft transition-colors hover:bg-lav-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}