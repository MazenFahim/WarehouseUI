import { useEffect, useState } from 'react'

export type Route = { path: string; query: URLSearchParams }

function read(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/login'
  const [path, qs = ''] = raw.split('?')
  return { path: path || '/login', query: new URLSearchParams(qs) }
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const hash = '#' + to
  if (opts.replace) {
    history.replaceState(null, '', hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = to
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function href(to: string) {
  return '#' + to
}
