import { useState } from 'react'

const API = import.meta.env.VITE_API_URL || ''

function Pill({ color, text }) {
  const colors = {
    red:    'bg-red-100 text-red-700',
    green:  'bg-green-100 text-green-700',
    amber:  'bg-amber-100 text-amber-800',
    blue:   'bg-blue-100 text-blue-700',
    slate:  'bg-slate-100 text-slate-600',
    orange: 'bg-orange-100 text-orange-700',
  }
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold mr-1 mb-1 ${colors[color] || colors.slate}`}>
      {text}
    </span>
  )
}

function Section({ title, color, children }) {
  const borders = { red:'border-red-200 bg-red-50', green:'border-green-200 bg-green-50',
    amber:'border-amber-200 bg-amber-50', blue:'border-blue-200 bg-blue-50',
    orange:'border-orange-200 bg-orange-50', slate:'border-slate-200 bg-slate-50' }
  return (
    <div className={`rounded-xl border p-3 ${borders[color] || borders.slate}`}>
      <div className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">{title}</div>
      {children}
    </div>
  )
}

export default function OBMPTestPage() {
  const [pingResult,   setPingResult]   = useState(null)
  const [obmpResult,   setObmpResult]   = useState(null)
  const [recipeResult, setRecipeResult] = useState(null)
  const [loading,      setLoading]      = useState('')
  const [error,        setError]        = useState(null)

  async function ping() {
    setLoading('ping')
    try {
      const r = await fetch(`${API}/api/test-engine/ping`)
      setPingResult(await r.json())
    } catch(e) { setError('Ping failed: ' + e.message) }
    setLoading('')
  }

  async function testRecipes() {
    setLoading('recipes')
    try {
      const r = await fetch(`${API}/api/test-engine/recipes`)
      setRecipeResult(await r.json())
    } catch(e) { setError('Recipe test failed: ' + e.message) }
    setLoading('')
  }

  async function runOBMP() {
    setLoading('obmp')
    setError(null)
    setObmpResult(null)
    try {
      const r = await fetch(`${API}/api/test-engine/obmp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || JSON.stringify(d))
      setObmpResult(d)
    } catch(e) { setError(e.message) }
    setLoading('')
  }

  const scoreColor = s => s >= 80 ? 'text-emerald-600' : s >= 60 ? 'text-blue-600' : s >= 40 ? 'text-amber-600' : 'text-red-600'

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50 p-4">
      <div className="max-w-4xl mx-auto space-y-4">

        {/* Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h1 className="text-2xl font-black text-slate-800 mb-1">🧪 Internal Engine Test</h1>
          <p className="text-slate-500 text-sm mb-4">
            Tests run <strong>without Gemini</strong>. Engine is deterministic — same input always gives same output.
          </p>
          <div className="flex flex-wrap gap-3">
            <button onClick={ping} disabled={loading === 'ping'}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-bold transition-all disabled:opacity-50">
              {loading === 'ping' ? '⏳...' : '① Ping Engine'}
            </button>
            <button onClick={testRecipes} disabled={loading === 'recipes'}
              className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-sm font-bold transition-all disabled:opacity-50">
              {loading === 'recipes' ? '⏳...' : '② Test Recipe DB'}
            </button>
            <button onClick={runOBMP} disabled={loading === 'obmp'}
              className="px-6 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-bold transition-all disabled:opacity-50">
              {loading === 'obmp' ? '⏳ Running...' : '③ Run OBMP Test'}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-800 text-sm font-mono">
            ❌ {error}
          </div>
        )}

        {/* Ping result */}
        {pingResult && (
          <div className={`rounded-xl p-4 text-sm font-mono border ${
            pingResult.status === 'ENGINE_OK'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'}`}>
            <strong>Engine Ping:</strong> {pingResult.status} &nbsp;|&nbsp;
            conflictEngine: {pingResult.conflictEngine ? '✅' : '❌'} &nbsp;|&nbsp;
            calorieCalculator: {pingResult.calorieCalculator ? '✅' : '❌'}
          </div>
        )}

        {/* Recipe DB result */}
        {recipeResult && (
          <div className={`rounded-xl p-4 border ${
            recipeResult.columnNamesCorrect
              ? 'bg-blue-50 border-blue-200'
              : 'bg-red-50 border-red-200'}`}>
            <div className="font-bold text-slate-700 mb-2">Recipe DB Check</div>
            <div className="text-sm mb-2">{recipeResult.verdict}</div>
            <div className="text-xs text-slate-500 mb-2">Total rows: {recipeResult.totalCountHeader}</div>
            {recipeResult.sampleVegetarian?.length > 0 && (
              <div className="text-xs">
                <strong>Sample veg recipes:</strong>{' '}
                {recipeResult.sampleVegetarian.map(r => r.recipe_name).join(' · ')}
              </div>
            )}
          </div>
        )}

        {/* OBMP Result */}
        {obmpResult && (
          <div className="space-y-4">

            {/* OBMP Claim Verdict — most important box */}
            <div className={`rounded-2xl border-2 p-5 ${
              obmpResult.obmpClaimVerification?.obmpClaimHolds
                ? 'border-emerald-400 bg-emerald-50'
                : 'border-red-400 bg-red-50'}`}>
              <div className="text-lg font-black mb-2">
                {obmpResult.obmpClaimVerification?.verdict}
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <span>Pull-before events: <strong>{obmpResult.obmpClaimVerification?.membersWithPulls} members</strong></span>
                <span>Portion adjustments: <strong>{obmpResult.obmpClaimVerification?.membersWithPortionAdj} members</strong></span>
                <span>Ingredient swaps: <strong>{obmpResult.obmpClaimVerification?.membersWithSwaps} members</strong></span>
              </div>
            </div>

            {/* Summary bar */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
              <div className="flex flex-wrap gap-6 items-center">
                <div>
                  <div className="text-xs text-slate-400 font-bold uppercase">Harmony Score</div>
                  <div className={`text-4xl font-black ${scoreColor(obmpResult.harmonyScore)}`}>
                    {obmpResult.harmonyScore}<span className="text-lg font-normal text-slate-400">/100</span>
                  </div>
                  <div className="text-sm text-slate-500">{obmpResult.harmonyLabel}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-bold uppercase">Conflicts Detected</div>
                  <div className="text-2xl font-black text-amber-600">{obmpResult.conflictCount}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-bold uppercase">Strictest Family Diet</div>
                  <div className="font-bold text-slate-700">{obmpResult.familyStrictDiet}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-bold uppercase">Engine</div>
                  <div className="text-xs text-emerald-600 font-bold">{obmpResult.engineStatus}</div>
                </div>
              </div>
              {obmpResult.globalExclusions?.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="text-xs font-bold text-slate-400 uppercase mb-2">
                    Global Exclusions — removed from ALL recipes in pool
                  </div>
                  <div className="flex flex-wrap">
                    {obmpResult.globalExclusions.map((e,i) => <Pill key={i} color="red" text={e} />)}
                  </div>
                </div>
              )}
            </div>

            {/* Per-member cards */}
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
              Per-Member OBMP Plate Modifiers (deterministic engine output)
            </div>
            {obmpResult.obmpPerMember?.map((m, i) => (
              <div key={i} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-xl font-black text-slate-800">{m.name}</h3>
                    <p className="text-sm text-slate-500">
                      {m.age}yr · {m.diet}
                      {m.conditions.length > 0 && <span className="text-amber-600"> · {m.conditions.join(' + ')}</span>}
                      {m.medications && (typeof m.medications === 'string' ? m.medications : m.medications.join(', ')) && <span className="text-purple-600"> · 💊 {typeof m.medications === 'string' ? m.medications : m.medications.join(', ')}</span>}
                    </p>
                  </div>
                  <div className="text-right bg-slate-50 rounded-xl px-4 py-2">
                    <div className="text-xs text-slate-400 font-bold uppercase">ICMR Target</div>
                    <div className="text-2xl font-black text-emerald-600">{m.dailyKcal} kcal</div>
                    <div className="text-xs text-slate-500">{m.dailyProteinG}g protein</div>
                    <div className="text-xs text-slate-400 mt-1">
                      B:{m.breakfastKcal} · L:{m.lunchKcal} · D:{m.dinnerKcal}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                  <Section title="Portion Rule" color="slate">
                    <div className="text-sm text-slate-700">{m.portionNote}</div>
                    {m.portionMultiplier !== 1.0 && (
                      <div className="mt-1 text-xs font-black text-amber-600">
                        × {m.portionMultiplier} of base portion
                        {m.portionMultiplier < 1
                          ? ` (${Math.round((1 - m.portionMultiplier) * 100)}% less than standard)`
                          : ` (${Math.round((m.portionMultiplier - 1) * 100)}% more than standard)`}
                      </div>
                    )}
                  </Section>

                  <Section title="Pull-Before Events" color={m.pullBeforeEvents.length ? 'amber' : 'slate'}>
                    {m.pullBeforeEvents.length ? (
                      <>
                        <div className="text-xs font-bold text-amber-700 mb-1">
                          Serve {m.name}'s plate BEFORE adding these to the pot:
                        </div>
                        <div className="flex flex-wrap">
                          {m.pullBeforeEvents.map((p,pi) => <Pill key={pi} color="amber" text={p} />)}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400">No pull-before events for this member</div>
                    )}
                  </Section>

                  {m.hardExclusions.length > 0 && (
                    <Section title="Hard Exclusions (never in recipe pool)" color="red">
                      <div className="flex flex-wrap">
                        {m.hardExclusions.slice(0,12).map((e,ei) => <Pill key={ei} color="red" text={e} />)}
                        {m.hardExclusions.length > 12 && (
                          <span className="text-xs text-red-400">+{m.hardExclusions.length - 12} more</span>
                        )}
                      </div>
                    </Section>
                  )}

                  {m.additions.length > 0 && (
                    <Section title="Additions / Extras for this plate" color="green">
                      <div className="flex flex-wrap">
                        {m.additions.map((a,ai) => <Pill key={ai} color="green" text={'+ ' + a} />)}
                      </div>
                    </Section>
                  )}

                  {Object.keys(m.substitutes).length > 0 && (
                    <Section title="Ingredient Substitutions" color="blue">
                      {Object.entries(m.substitutes).map(([from, to]) => (
                        <div key={from} className="text-xs text-blue-700 mb-1">
                          <span className="line-through text-slate-400">{from}</span>
                          <span className="mx-1">→</span>
                          <strong>{to}</strong>
                        </div>
                      ))}
                    </Section>
                  )}

                  {m.clinicalWarnings.length > 0 && (
                    <Section title="Clinical Warnings" color="orange">
                      {m.clinicalWarnings.map((w,wi) => (
                        <div key={wi} className="text-xs text-orange-800 mb-1">⚕️ {w}</div>
                      ))}
                    </Section>
                  )}

                </div>
              </div>
            ))}

            {/* Sample meal card — OBMP proof */}
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1 mt-2">
              Sample OBMP Meal Card — One Base, Different Plates
            </div>
            <div className="bg-white rounded-2xl shadow-sm border-2 border-emerald-300 p-5">
              <div className="text-xs text-emerald-600 font-bold uppercase mb-1">
                {obmpResult.sampleMealCard?.slot}
              </div>
              <div className="text-xl font-black text-slate-800 mb-1">
                {obmpResult.sampleMealCard?.baseDish}
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-xs font-bold text-emerald-700 mb-4">
                {obmpResult.sampleMealCard?.cookingNote}
              </div>
              <div className="space-y-3">
                {obmpResult.sampleMealCard?.memberPlates?.map((p, i) => (
                  <div key={i} className="border border-slate-100 rounded-xl p-4">
                    <div className="font-bold text-slate-800 mb-2">🍽️ {p.member}'s Plate</div>
                    {p.pullBefore && (
                      <div className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
                        {p.pullBefore}
                      </div>
                    )}
                    <div className="text-xs text-slate-600 mb-1">{p.portionNote}</div>
                    {p.portionMultiplier !== 1.0 && (
                      <div className="text-xs font-bold text-amber-600 mb-1">
                        Serve {Math.round(p.portionMultiplier * 100)}% of base quantity
                      </div>
                    )}
                    <div className="flex flex-wrap mt-1">
                      {p.extraAdd.map((a,ai) => <Pill key={ai} color="green" text={'+ ' + a} />)}
                    </div>
                    {Object.entries(p.swap || {}).map(([f, t]) => (
                      <div key={f} className="text-xs text-blue-600">
                        Replace <span className="line-through text-slate-400">{f}</span> → <strong>{t}</strong>
                      </div>
                    ))}
                    {p.warnings.map((w, wi) => (
                      <div key={wi} className="text-xs text-orange-700 mt-1">⚕️ {w}</div>
                    ))}
                    {!p.pullBefore && p.portionMultiplier === 1.0 && p.extraAdd.length === 0 && Object.keys(p.swap||{}).length === 0 && (
                      <div className="text-xs text-slate-400">Standard plate — no modifications</div>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  )
}
