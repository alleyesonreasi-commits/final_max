import { create } from 'zustand'

function getSavedLang() {
  try { return localStorage.getItem('nutrinext_lang') || 'en' } catch { return 'en' }
}

export const useAppStore = create((set, get) => ({
  language: getSavedLang(),
  setLanguage: (lang) => {
    try { localStorage.setItem('nutrinext_lang', lang) } catch {}
    set({ language: lang })
  },

  currentMemberId: null,
  setCurrentMemberId: (id) => set({ currentMemberId: id }),

  members: [],
  setMembers: (members) => set({ members }),

  todaysMeals: null,
  setTodaysMeals: (meals) => set({ todaysMeals: meals }),

  calorieStatus: { consumed: 0, target: 0, remaining: 0 },
  setCalorieStatus: (status) => set({ calorieStatus: status }),

  activePlan: null,
  setActivePlan: (plan) => set({ activePlan: plan }),

  rebalanceAlert: null,
  setRebalanceAlert: (alert) => set({ rebalanceAlert: alert }),
  clearRebalanceAlert: () => set({ rebalanceAlert: null }),

  vratStatus: null,
  setVratStatus: (status) => set({ vratStatus: status }),

  familyId: null,
  setFamilyId: (id) => set({ familyId: id }),
}))
