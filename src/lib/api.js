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
    getFamily: () => request('GET', '/profile/family'),
    createFamily: (data) => request('POST', '/profile/family', data),
    updateFamily: (data) => request('PUT', '/profile/family', data),
    addMember: (data) => request('POST', '/profile/member', data),
    updateMember: (id, data) => request('PUT', `/profile/member/${id}`, data),
    deleteMember: (id) => request('DELETE', `/profile/member/${id}`),
  },

  dailyFeed: {
    getToday: (memberId) => request('GET', `/daily-feed?member_id=${memberId}`),
  },

  mealPlan: {
    getLatest: () => request('GET', '/meal-plan/latest'),
    generate: (data) => request('POST', '/meal-plan/generate', data),
  },

  rebalance: {
    logAndAdjust: (data) => request('POST', '/rebalance/log-and-adjust', data),
  },

  scanPantry: (formData) => uploadFile('/scan-pantry', formData),

  grocery: {
    getPerishables: (planId, memberName) => {
      let q = `/grocery/perishables?meal_plan_id=${planId}`
      if (memberName) q += `&member_name=${encodeURIComponent(memberName)}`
      return request('GET', q)
    },
    getProvenance: (planId, itemName) =>
      request('GET', `/grocery/item-provenance/${encodeURIComponent(itemName)}?meal_plan_id=${planId}`),
  },

  chat: {
    sendMessage: (data) => request('POST', '/chat/message', data),
  },

  vrat: {
    getTypes: () => request('GET', '/vrat/types'),
    getRules: (vratType) => request('GET', `/vrat/rules/${encodeURIComponent(vratType)}`),
    getCalendar: (memberId) => request('GET', `/vrat/calendar?member_id=${memberId}`),
    addEntry: (data) => request('POST', '/vrat/calendar', data),
    updateEntry: (id, data) => request('PUT', `/vrat/calendar/${id}`, data),
    deleteEntry: (id) => request('DELETE', `/vrat/calendar/${id}`),
    getActive: (memberId, dateStr) => request('GET', `/vrat/active?member_id=${memberId}${dateStr ? `&date=${dateStr}` : ''}`),
    getUpcoming: (memberId) => request('GET', `/vrat/upcoming?member_id=${memberId}`),
  },

  health: () => request('GET', '/health'),
}
