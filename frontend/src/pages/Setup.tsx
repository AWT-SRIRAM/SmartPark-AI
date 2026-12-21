import { ParkingSquare, Construction } from 'lucide-react'

export default function Setup() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-5 text-slate-950">
      <section className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200">
        <header className="flex items-center gap-3 bg-slate-950 px-8 py-6 text-xl font-semibold text-white">
          <ParkingSquare className="text-emerald-400" size={32} /> SmartPark AI
        </header>
        <div className="p-8">
          <p className="flex items-center gap-2 text-sm font-semibold text-teal-800">
            <Construction size={18} /> Development preview
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">Campus parking</h1>
          <p className="mt-3 leading-relaxed text-slate-600">
            The dashboard is under construction. Live parking availability is not connected yet.
          </p>
        </div>
      </section>
    </main>
  )
}
