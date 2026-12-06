import { Link } from "react-router-dom";
import { CalendarDays, ArrowRight } from "lucide-react";

function formatDate(isoDate) {
  return new Date(isoDate + "T00:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function RecentEntries({ entries }) {
  return (
    <section className="rounded-3xl bg-white p-6 shadow-soft">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Recent Entries</h2>
        <Link
          to="/journal"
          className="flex items-center gap-1 text-sm font-bold text-lav-500 hover:text-lav-600"
        >
          View all <ArrowRight size={16} />
        </Link>
      </div>

      <ul className="flex flex-col gap-4">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="rounded-2xl border border-lav-100 bg-gradient-to-br from-white to-lav-50 p-4 transition-all hover:-translate-y-0.5 hover:shadow-soft"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-base font-semibold text-ink">
                {entry.title}
              </h3>
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-soft">
                <CalendarDays size={13} />
                {formatDate(entry.date)}
              </span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">
              {entry.preview}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}