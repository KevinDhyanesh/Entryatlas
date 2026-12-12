import { useEffect, useState } from 'react'

const routeFromHash = () => window.location.hash.replace(/^#\/?/, '')

const buildingRoutePrefix = 'building/'

/** The route that shows one building in the directory: #/building/north-library. */
export const buildingRoute = (buildingId: string) => `${buildingRoutePrefix}${encodeURIComponent(buildingId)}`

/** The building a route names, or null when it names none. */
export function buildingIdFromRoute(route: string): string | null {
  if (!route.startsWith(buildingRoutePrefix)) return null
  try {
    return decodeURIComponent(route.slice(buildingRoutePrefix.length)) || null
  } catch {
    return null
  }
}

/** The directory page answers both #/directory and #/building/<id>. */
export const isDirectoryRoute = (route: string) => route === 'directory' || route.startsWith(buildingRoutePrefix)

/**
 * The current hash route (#/directory, #/building/<id>, #/login, #/signup, #/reviewer,
 * #/my-reports). The directory is public, so it is the default page.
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
