import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import {
  Search, X, ChefHat, Clock, ArrowLeft, SlidersHorizontal
} from 'lucide-react'

const PAGE_SIZE = 20

const DIET_FILTERS = [
  { label: 'All',        value: '' },
  { label: 'Veg',        value: 'Vegetarian' },
  { label: 'Non-Veg',   value: 'Non Vegetarian' },
  { label: 'Vegan',     value: 'Vegan' },
  { label: 'Jain',      value: 'Jain' },
]

const COURSE_FILTERS = [
  { label: 'All',        value: '' },
  { label: 'Breakfast',  value: 'Indian Breakfast' },
  { label: 'Lunch',      value: 'Lunch' },
  { label: 'Dinner',     value: 'Dinner' },
  { label: 'Snack',      value: 'Snack' },
  { label: 'Dessert',    value: 'Dessert' },
  { label: 'Side Dish',  value: 'Side Dish' },
]

const DIET_COLOR = {
  'Vegetarian':     'bg-emerald-50 text-emerald-700 border-emerald-100',
  'Non Vegetarian': 'bg-rose-50 text-rose-700 border-rose-100',
  'Vegan':          'bg-teal-50 text-teal-700 border-teal-100',
  'Jain':           'bg-stone-50 text-stone-700 border-stone-100',
}
const dietColor = d => DIET_COLOR[d] || 'bg-slate-50 text-slate-600 border-slate-100'

const glass = 'bg-white/70 backdrop-blur-xl border border-white/50 rounded-[20px] shadow-[0_8px_32px_rgba(0,0,0,0.08)]'

function Bg() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden"
      style={{background:'linear-gradient(135deg,#f0fdf9 0%,#ecfdf5 40%,#e0f2fe 100%)'}}>
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-25"
        style={{background:'radial-gradient(circle,#6ee7b7,transparent 70%)',filter:'blur(60px)'}}/>
      <div className="absolute top-1/2 -right-24 w-80 h-80 rounded-full opacity-20"
        style={{background:'radial-gradient(circle,#a5f3fc,transparent 70%)',filter:'blur(50px)'}}/>
    </div>
  )
}

function RecipeCard({ recipe, onClick }) {
  return (
    <button
      onClick={() => onClick(recipe)}
      className={`${glass} p-4 text-left w-full hover:scale-[1.02] active:scale-[0.98]
        transition-all duration-200 hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] flex flex-col gap-2`}>

      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold text-slate-800 text-sm leading-snug line-clamp-2 flex-1">
          {recipe.recipe_name}
        </h3>
        {recipe.diet && (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${dietColor(recipe.diet)}`}>
            {recipe.diet === 'Non Vegetarian' ? 'Non-Veg' : recipe.diet}
          </span>
        )}
      </div>

      {recipe.course && (
        <p className="text-[11px] text-slate-400 font-medium">{recipe.course}</p>
      )}

      <div className="flex items-center gap-3 mt-auto">
        {recipe.total_time_mins > 0 && (
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <Clock size={11} strokeWidth={2}/>
            <span>{recipe.total_time_mins} min</span>
          </div>
        )}
        {recipe.cuisine && (
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <ChefHat size={11} strokeWidth={2}/>
            <span className="truncate max-w-[90px]">{recipe.cuisine}</span>
          </div>
        )}
        <div className="ml-auto text-[10px] font-bold text-[#00C58A]">View →</div>
      </div>
    </button>
  )
}

function SkeletonCard() {
  return (
    <div className={`${glass} p-4 flex flex-col gap-2 animate-pulse`}>
      <div className="h-4 bg-slate-200 rounded-xl w-3/4"/>
      <div className="h-3 bg-slate-100 rounded-xl w-1/2"/>
      <div className="h-3 bg-slate-100 rounded-xl w-1/3 mt-1"/>
    </div>
  )
}

export default function RecipesPage() {
  const navigate = useNavigate()

  const [query,      setQuery]      = useState('')
  const [diet,       setDiet]       = useState('')
  const [course,     setCourse]     = useState('')
  const [recipes,    setRecipes]    = useState([])
  const [loading,    setLoading]    = useState(true)
  const [loadingMore,setLoadingMore]= useState(false)
  const [hasMore,    setHasMore]    = useState(true)
  const [page,       setPage]       = useState(0)
  const [total,      setTotal]      = useState(0)
  const [showFilters,setShowFilters]= useState(false)

  const searchTimeout = useRef(null)
  const isFirstMount  = useRef(true)

  const fetchRecipes = useCallback(async (newPage, newQuery, newDiet, newCourse, append) => {
    if (newPage === 0) setLoading(true)
    else setLoadingMore(true)

    try {
      let q = supabase
        .from('recepies')
        .select('"RecipeName","Diet","Course","Cuisine","TotalTimeInMins"', { count: 'exact' })
        .range(newPage * PAGE_SIZE, (newPage + 1) * PAGE_SIZE - 1)
        .order('RecipeName', { ascending: true })

      if (newQuery.trim()) {
        q = q.ilike('RecipeName', `%${newQuery.trim()}%`)
      }
      if (newDiet) {
        q = q.ilike('Diet', `%${newDiet}%`)
      }
      if (newCourse) {
        q = q.ilike('Course', `%${newCourse}%`)
      }

      const { data, error, count } = await q
      if (error) throw error

      const rows = (data || []).map(r => ({
        recipe_name: r.RecipeName,
        diet: r.Diet,
        course: r.Course,
        cuisine: r.Cuisine,
        total_time_mins: r.TotalTimeInMins,
      }))
      if (append) {
        setRecipes(prev => [...prev, ...rows])
      } else {
        setRecipes(rows)
      }
      setTotal(count || 0)
      setHasMore(rows.length === PAGE_SIZE)
    } catch (err) {
      console.error('[RecipesPage] fetch error:', err.message)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => {
    fetchRecipes(0, '', '', '', false)
  }, [fetchRecipes])

  useEffect(() => {
    if (isFirstMount.current) { isFirstMount.current = false; return }
    clearTimeout(searchTimeout.current)
    searchTimeout.current = setTimeout(() => {
      setPage(0)
      setHasMore(true)
      fetchRecipes(0, query, diet, course, false)
    }, 350)
    return () => clearTimeout(searchTimeout.current)
  }, [query, diet, course, fetchRecipes])

  const loadMore = () => {
    if (loadingMore || !hasMore) return
    const nextPage = page + 1
    setPage(nextPage)
    fetchRecipes(nextPage, query, diet, course, true)
  }

  const clearFilters = () => {
    setQuery('')
    setDiet('')
    setCourse('')
    setPage(0)
    setHasMore(true)
  }

  const hasActiveFilters = query || diet || course

  const openRecipe = recipe => {
    navigate('/recipe', {
      state: {
        mealName: recipe.recipe_name,
        dayName:    '',
        mealType:   recipe.course || '',
        memberPlates: {},
        backPath:   '/recipes',
      }
    })
  }

  return (
    <div className="min-h-screen pb-24"><Bg/>

      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            <button onClick={() => navigate('/dashboard')}
              className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition shrink-0">
              <ArrowLeft size={18} className="text-slate-600"/>
            </button>
            <div className="flex-1">
              <p className="text-[10px] text-[#00956A] font-black uppercase tracking-widest">NutriNext</p>
              <p className="text-sm font-black text-slate-800 leading-tight">
                Recipe Library
                {total > 0 && <span className="font-normal text-slate-400 ml-1.5 text-xs">{total.toLocaleString('en-IN')} recipes</span>}
              </p>
            </div>
            <button
              onClick={() => setShowFilters(f => !f)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition shrink-0 ${
                showFilters || hasActiveFilters
                  ? 'bg-[#00C58A] text-white'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }`}>
              <SlidersHorizontal size={16}/>
            </button>
          </div>

          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search dal, biryani, upma..."
              className="w-full pl-9 pr-10 py-2.5 rounded-2xl border border-white/50 bg-white/80 text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C58A]/40"
            />
            {query && (
              <button onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={15}/>
              </button>
            )}
          </div>

          {showFilters && (
            <div className="mt-3 space-y-2.5">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Diet</p>
                <div className="flex gap-2 flex-wrap">
                  {DIET_FILTERS.map(f => (
                    <button key={f.value}
                      onClick={() => setDiet(diet === f.value ? '' : f.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        diet === f.value
                          ? 'bg-[#00C58A] text-white border-[#00C58A]'
                          : 'bg-white/70 text-slate-600 border-white/50 hover:border-[#00C58A]/40'
                      }`}>
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Course</p>
                <div className="flex gap-2 flex-wrap">
                  {COURSE_FILTERS.map(f => (
                    <button key={f.value}
                      onClick={() => setCourse(course === f.value ? '' : f.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        course === f.value
                          ? 'bg-[#00C58A] text-white border-[#00C58A]'
                          : 'bg-white/70 text-slate-600 border-white/50 hover:border-[#00C58A]/40'
                      }`}>
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              {hasActiveFilters && (
                <button onClick={clearFilters}
                  className="text-xs text-slate-400 hover:text-slate-600 underline">
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-5">

        {hasActiveFilters && !showFilters && (
          <div className="flex gap-2 flex-wrap mb-4">
            {query && (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-[#00C58A]/10 text-[#00956A] rounded-full text-xs font-semibold">
                "{query}"
                <button onClick={() => setQuery('')}><X size={11}/></button>
              </div>
            )}
            {diet && (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-[#00C58A]/10 text-[#00956A] rounded-full text-xs font-semibold">
                {diet}
                <button onClick={() => setDiet('')}><X size={11}/></button>
              </div>
            )}
            {course && (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-[#00C58A]/10 text-[#00956A] rounded-full text-xs font-semibold">
                {course}
                <button onClick={() => setCourse('')}><X size={11}/></button>
              </div>
            )}
          </div>
        )}

        {!loading && (
          <p className="text-xs text-slate-400 font-medium mb-3">
            {total > 0
              ? `${total.toLocaleString('en-IN')} results ${hasActiveFilters ? 'for your filters' : ''}`
              : 'No recipes found — try a different search'}
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i}/>)}
          </div>
        ) : recipes.length === 0 ? (
          <div className={`${glass} p-10 text-center`}>
            <ChefHat size={36} className="text-slate-200 mx-auto mb-3" strokeWidth={1.5}/>
            <p className="text-slate-600 font-bold text-sm">No recipes found</p>
            <p className="text-slate-400 text-xs mt-1">Try a different search or clear your filters</p>
            <button onClick={clearFilters}
              className="mt-4 text-[#00956A] font-bold text-sm hover:text-[#00C58A] transition">
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recipes.map((r, i) => (
                <RecipeCard key={`${r.recipe_name}-${i}`} recipe={r} onClick={openRecipe}/>
              ))}
            </div>

            {hasMore && (
              <div className="mt-6 text-center">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="px-8 py-3 rounded-2xl text-sm font-bold text-white transition-all disabled:opacity-60"
                  style={{background:'linear-gradient(135deg,#00C58A,#00956A)'}}>
                  {loadingMore
                    ? <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin inline-block"/>
                        Loading...
                      </span>
                    : `Load More (${Math.min(PAGE_SIZE, total - recipes.length)} more)`
                  }
                </button>
              </div>
            )}

            {!hasMore && recipes.length > 0 && (
              <p className="text-center text-xs text-slate-400 mt-6 pb-2">
                All {total.toLocaleString('en-IN')} recipes shown
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
