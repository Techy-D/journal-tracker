import { Sparkles } from "lucide-react";

export default function PlaceholderPage({ title, message }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="max-w-md rounded-3xl bg-white p-10 text-center shadow-soft">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-200 to-lav-200 text-white">
          <Sparkles size={26} />
        </div>
        <h1 className="font-display text-3xl font-semibold">{title}</h1>
        <p className="mt-3 text-ink-soft">{message}</p>
      </div>
    </div>
  );
}