export default function AuthLayout({ children, side }) {
  const headlines = {
    login: { lines: ['Nourish every', 'life in your', 'home.'] },
    register: { lines: ["Your family's", 'health starts', 'here.'] },
  }
  const { lines } = headlines[side] || headlines.login

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{
        background: 'linear-gradient(145deg, #ffffff 0%, #f0fdf4 40%, #ecfdf5 70%, #f9fafb 100%)',
      }}
    >
      <div
        className="absolute w-[500px] h-[500px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(134,239,172,0.25) 0%, transparent 70%)',
          top: '-120px',
          right: '-80px',
          filter: 'blur(60px)',
        }}
      />
      <div
        className="absolute w-[400px] h-[400px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(167,243,208,0.2) 0%, transparent 70%)',
          bottom: '-80px',
          left: '-60px',
          filter: 'blur(80px)',
        }}
      />

      <div className="relative z-10 w-full max-w-md md:max-w-lg lg:max-w-5xl lg:flex lg:items-center lg:gap-16">
        <div className="lg:flex-1 lg:max-w-lg">
          <div className="flex items-center gap-3 mb-8 justify-center lg:justify-start">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl shadow-sm"
              style={{
                background: '#166534',
                border: '1px solid rgba(22,101,52,0.15)',
              }}
            >
              🥗
            </div>
            <span className="font-bold text-xl tracking-tight" style={{ color: '#111827' }}>NutriNext</span>
          </div>

          <div className="mb-6 text-center lg:text-left lg:mb-0">
            <h1 className="text-4xl lg:text-5xl xl:text-6xl font-bold tracking-tight leading-[1.1]">
              {lines.map((line, i) => (
                <span
                  key={i}
                  className="block"
                  style={{
                    color: i === lines.length - 1 ? '#16a34a' : '#111827',
                  }}
                >
                  {line}
                </span>
              ))}
            </h1>
            <p className="hidden lg:block text-base text-slate-400 mt-4 leading-relaxed max-w-sm">
              Personalized nutrition for every member of your family, powered by AI and rooted in Indian food culture.
            </p>
          </div>
        </div>

        <div className="w-full lg:w-[420px] lg:flex-shrink-0">
          <div
            className="rounded-3xl p-8"
            style={{
              background: 'rgba(255, 255, 255, 0.75)',
              border: '1px solid rgba(0, 0, 0, 0.07)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,0.9)',
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
