export default function App() {
  return (
    <main className="min-h-screen bg-[#f5f7f2] text-[#18372b]">
      <header className="border-b border-emerald-950/10 bg-white px-8 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="text-xl font-bold tracking-wide">REVALORIS</div>
          <span className="text-sm text-emerald-900/60">Circular Materials Marketplace</span>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-8 py-20">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
          AI-powered circularity
        </p>
        <h1 className="max-w-3xl text-5xl font-bold tracking-tight">
          Turn resources into opportunities.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-slate-600">
          Discover by-products, assess material compatibility and connect businesses.
        </p>
        <div className="mt-8 rounded-xl border border-emerald-900/10 bg-white p-6 shadow-sm">
          <p className="font-semibold">Development environment is running.</p>
          <p className="mt-2 text-sm text-slate-600">
            Founder 3: replace this starter screen with the role-based application shell.
          </p>
        </div>
      </section>
    </main>
  )
}
