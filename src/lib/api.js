import { supabase } from './supabase'
import { useAppStore } from './store'

const BASE = '/api'

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession()
  const store = useAppStore.getState()
  return {
    'Content-Type': 'application/json',
    ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    'X-Language': store.language || 'en',
    'X-User-Id': session?.user?.id || '',
    'X-Member-Id': store.currentMemberId || '',
  }
}

async function request(method, path, body) {
  const headers = await getAuthHeaders()
  const opts = { method, headers }
  if (body && method !== 'GET') {
    opts.body = JSON.stringify(body)
  }
  const res = await fetch(`${BASE}${path}`, opts)
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { data = { raw: text } }
  if (!res.ok) throw new Error(data.error || data.raw || `Request failed (${res.status})`)
  return data
}

async function uploadFile(path, formData) {
  const { data: { session } } = await supabase.auth.getSession()
  const store = useAppStore.getState()
  const headers = {}
  if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
  headers['X-Language'] = store.language || 'en'
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers, body: formData })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`)
  return data
}

export const api = {
  profile: {
    getMembers: () => request('GET', '/profile/members'),
    getMember: (id) => request('GET', `/profile/members/${id}`),
    createMember: (data) => request('POST', '/profile/members', data),
    updateMember: (id, data) => request('PUT', `/profile/members/${id}`, data),
    deleteMember: (id) => request('DELETE', `/profile/members/${id}`),
    getUserProfile: () => request('GET', '/profile/user'),
    updateUserProfile: (data) => request('PUT', '/profile/user', data),
  },

  dailyFeed: {
    getToday: (memberId) => request('GET', `/daily-feed/today${memberId ? `?member_id=${memberId}` : ''}`),
    getTodayAll: () => request('GET', '/daily-feed/today'),
  },

  mealPlan: {
    getCurrent: () => request('GET', '/meal-plan/current'),
    generate: (data) => request('POST', '/meal-plan/generate', data),
    getStatus: (jobId) => request('GET', `/meal-plan/status/${jobId}`),
  },

  rebalance: {
    logAndAdjust: (data) => request('POST', '/rebalance/log-and-adjust', data),
  },

  pantry: {
    scan: (formData) => uploadFile('/pantry/scan', formData),
    getItems: () => request('GET', '/pantry/items'),
    addItem: (data) => request('POST', '/pantry/items', data),
    updateItem: (id, data) => request('PUT', `/pantry/items/${id}`, data),
    deleteItem: (id) => request('DELETE', `/pantry/items/${id}`),
    getRecipeSuggestions: () => request('GET', '/pantry/recipe-suggestions'),
  },

  grocery: {
    getPerishables: (planId, memberName) => {
      let q = `/grocery/perishables?meal_plan_id=${planId}`
      if (memberName) q += `&member_name=${encodeURIComponent(memberName)}`
      return request('GET', q)
    },
    getProvenance: (planId, itemName) =>
      request('GET', `/grocery/item-provenance/${encodeURIComponent(itemName)}?meal_plan_id=${planId}`),
    getStaples: (planId) => request('GET', `/grocery/staples?meal_plan_id=${planId}`),
  },

  chat: {
    sendMessage: (data) => request('POST', '/chat/message', data),
  },

  vrat: {
    getCalendar: (memberId) => request('GET', `/vrat/calendar${memberId ? `?member_id=${memberId}` : ''}`),
    addEntry: (data) => request('POST', '/vrat/calendar', data),
    updateEntry: (id, data) => request('PUT', `/vrat/calendar/${id}`, data),
    deleteEntry: (id) => request('DELETE', `/vrat/calendar/${id}`),
    getGuidance: (vratType) => request('GET', `/vrat/guidance?type=${encodeURIComponent(vratType)}`),
  },

  voice: {
    stt: (formData) => uploadFile('/voice/stt', formData),
    tts: (data) => request('POST', '/voice/tts', data),
  },
}
