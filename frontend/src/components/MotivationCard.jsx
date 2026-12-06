import { Heart } from "lucide-react";

export default function MotivationCard({ message }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-lav-200 via-blush-100 to-cream-100 p-6 shadow-soft sm:p-8">
      <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/40" />
      <div className="relative flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-blush-500 shadow-sm">
          <Heart size={22} fill="currentColor" />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-lav-600">
            A little note for you
          </p>
          <p className="mt-1 font-display text-lg font-medium leading-snug text-ink sm:text-xl">
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}