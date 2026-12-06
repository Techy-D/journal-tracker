const tones = {
  blush: {
    card: "bg-gradient-to-br from-blush-50 to-blush-100",
    icon: "bg-white text-blush-500",
  },
  lavender: {
    card: "bg-gradient-to-br from-lav-50 to-lav-100",
    icon: "bg-white text-lav-500",
  },
  cream: {
    card: "bg-gradient-to-br from-cream-50 to-cream-200",
    icon: "bg-white text-amber-500",
  },
};

export default function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "blush",
}) {
  const styles = tones[tone];

  return (
    <div
      className={`rounded-3xl p-5 shadow-soft transition-transform duration-300 hover:-translate-y-1 ${styles.card}`}
    >
      <div
        className={`mb-4 flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm ${styles.icon}`}
      >
        <Icon size={22} />
      </div>
      <p className="text-sm font-semibold text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold text-ink">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}