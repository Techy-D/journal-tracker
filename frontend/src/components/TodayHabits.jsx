import HabitItem from "./HabitItem";

export default function TodayHabits({ habits, onToggle }) {
  const completedCount = habits.filter((h) => h.completed).length;
  const percent = habits.length
    ? Math.round((completedCount / habits.length) * 100)
    : 0;

  return (
    <section className="rounded-3xl bg-white p-6 shadow-soft">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">Today's Habits</h2>
          <p className="text-sm text-ink-soft">
            {completedCount} of {habits.length} done
          </p>
        </div>
        <span className="rounded-full bg-blush-100 px-3 py-1 text-sm font-bold text-blush-500">
          {percent}%
        </span>
      </div>

      {/* Progress bar */}
      <div className="mb-5 h-2.5 overflow-hidden rounded-full bg-cream-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blush-300 to-lav-400 transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="flex flex-col gap-3">
        {habits.map((habit) => (
          <HabitItem key={habit.id} habit={habit} onToggle={onToggle} />
        ))}
      </ul>
    </section>
  );
}