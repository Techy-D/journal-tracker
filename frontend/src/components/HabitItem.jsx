import { Check } from "lucide-react";

export default function HabitItem({ habit, onToggle }) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={habit.completed}
        onClick={() => onToggle(habit.id)}
        className={`group flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left transition-all ${
          habit.completed
            ? "border-lav-200 bg-lav-50"
            : "border-blush-100 bg-white hover:border-blush-200 hover:bg-blush-50"
        }`}
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
            habit.completed
              ? "border-lav-400 bg-lav-400 text-white"
              : "border-blush-200 bg-white text-transparent group-hover:border-blush-300"
          }`}
        >
          <Check size={16} strokeWidth={3} />
        </span>

        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-sm font-bold transition-colors ${
              habit.completed ? "text-ink-soft line-through" : "text-ink"
            }`}
          >
            {habit.name}
          </span>
          <span className="block truncate text-xs text-ink-soft">
            {habit.detail}
          </span>
        </span>
      </button>
    </li>
  );
}