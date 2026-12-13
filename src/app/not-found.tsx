import Link from "next/link";
import { ArrowLeft, Pizza } from "lucide-react";

export const metadata = {
  title: "Page not found | Urban Spice",
};

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl text-center space-y-6 relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-red-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-red-600 flex items-center justify-center mx-auto shadow-xl shadow-amber-500/20">
          <Pizza className="w-8 h-8 text-slate-950" />
        </div>

        <div className="relative space-y-2">
          <p className="text-6xl font-black text-amber-400 tracking-tight">404</p>
          <h1 className="text-xl font-extrabold text-white">This slice is missing</h1>
          <p className="text-sm text-slate-400">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
        </div>

        <div className="relative flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to menu
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-800 transition-colors"
          >
            Staff login
          </Link>
        </div>
      </div>
    </div>
  );
}
