import { useEffect, useState } from 'react'

const routeFromHash = () => window.location.hash.replace(/^#\/?/, '')

/**
 * The current hash route (#/directory, #/login, #/signup, #/reviewer, #/my-reports). The
 * directory is public, so it is the default page.
 */
export function useRoute() {
  const [route, setRoute] = useState(() => routeFromHash() || 'directory')

  useEffect(() => {
    const onHashChange = () => setRoute(routeFromHash() || 'directory')
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  function navigate(nextRoute: string) {
    window.location.hash = `/${nextRoute}`
    setRoute(nextRoute)
  }

  return { route, navigate }
}
