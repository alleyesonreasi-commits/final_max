import { useState } from 'react'

export default function FormField({ label, type = 'text', value, onChange, placeholder, required }) {
  const [focused, setFocused] = useState(false)

  return (
    <div>
      <label
        className="block text-xs font-semibold mb-2 tracking-widest uppercase"
        style={{ color: focused ? '#16a34a' : '#9ca3af', transition: 'color 0.2s' }}
      >
        {label}
      </label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="w-full px-4 py-3 text-sm outline-none rounded-xl transition-all duration-200"
        style={{
          background: focused ? '#ffffff' : 'rgba(255,255,255,0.6)',
          border: `1px solid ${focused ? 'rgba(22,163,74,0.5)' : 'rgba(0,0,0,0.1)'}`,
          color: '#111827',
          boxShadow: focused ? '0 0 0 3px rgba(22,163,74,0.08)' : '0 1px 2px rgba(0,0,0,0.04)',
        }}
      />
    </div>
  )
}
