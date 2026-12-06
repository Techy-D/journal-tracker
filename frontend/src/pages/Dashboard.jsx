import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, CheckCircle2, Flame, Pencil } from "lucide-react";
import StatCard from "../components/StatCard";
import TodayHabits from "../components/TodayHabits";
import RecentEntries from "../components/RecentEntries";
import MotivationCard from "../components/MotivationCard";
import {
  user,
  initialHabits,
  recentEntries,
  stats,
  motivationalMessages,
} from "../data/sampleData";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function Dashboard() {
  const [habits, setHabits] = useState(initialHabits);

  const today = new Date();
  const formattedDate = today.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  // Pick a message based on the day so it changes daily but stays stable
  const message = motivationalMessages[today.getDate() % motivationalMessages.length];

  const completedCount = habits.filter((h) => h.completed).length;

  const toggleHabit = (id) => {
    setHabits((prev) =>
      prev.map((habit) =>
        habit.id === id ? { ...habit, completed: !habit.completed } : habit
      )
    );
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {/* Welcome + CTA */}
      <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-lav-400">
            {formattedDate}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
            {getGreeting()}, {user.name}{" "}
            <span className="text-blush-400">✿</span>
          </h1>
          <p className="mt-2 text-ink-soft">
            Ready to capture today's little moments?
          </p>
        </div>

        <Link
          to="/journal"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blush-400 to-lav-500 px-7 py-4 text-base font-bold text-white shadow-dreamy transition-all hover:-translate-y-0.5 hover:brightness-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-lav-200"
        >
          <Pencil size={20} />
          Write Today's Entry
        </Link>
      </section>

      {/* Overview cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
        <StatCard
          icon={BookOpen}
          label="Journal Entries"
          value={stats.totalEntries}
          hint="Stories you've kept"
          tone="blush"
        />
        <StatCard
          icon={CheckCircle2}
          label="Habits Completed"
          value={`${completedCount} / ${habits.length}`}
          hint="Done today"
          tone="lavender"
        />
        <StatCard
          icon={Flame}
          label="Current Streak"
          value={`${stats.currentStreak} days`}
          hint="Keep the glow going"
          tone="cream"
        />
      </section>

      {/* Habits + Entries */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <TodayHabits habits={habits} onToggle={toggleHabit} />
        <RecentEntries entries={recentEntries} />
      </section>

      {/* Motivation */}
      <MotivationCard message={message} />
    </div>
  );
}