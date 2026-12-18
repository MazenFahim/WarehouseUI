export const PASSWORD_RULES = [
  { id: 'len', label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { id: 'upper', label: '1 uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'num', label: '1 number', test: (p: string) => /\d/.test(p) },
  { id: 'special', label: '1 special character', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
]

export function isStrong(p: string) {
  return PASSWORD_RULES.every((r) => r.test(p))
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const CORPORATE_RE = /^[a-z0-9._%+-]+@rmo\.eg$/i

export function generateTempPassword() {
  const words = ['Cedar', 'Delta', 'Harbor', 'Orbit', 'Summit', 'Falcon', 'Atlas']
  const sym = ['!', '#', '$', '@', '%']
  return (
    words[Math.floor(Math.random() * words.length)] +
    sym[Math.floor(Math.random() * sym.length)] +
    Math.floor(1000 + Math.random() * 9000)
  )
}
