import { useEffect, useRef, useState } from 'react'
import { demoBuildings, type DemoBuilding } from '../data/buildings'
import type { AccessNeed } from '../data/features'
import { applyFeatureRows, loadSharedDirectory, subscribeToSharedFeatureChanges } from '../lib/entryAtlasData'
import { friendlyErrorMessage } from '../lib/friendlyError'
import { supabaseConfigured } from '../lib/supabaseClient'
import { buildingIdFromRoute, buildingRoute } from './useRoute'

/** The building list: the shared directory, or demo data in demo mode. Anyone can read it. */
export function useDirectory() {
  const [buildings, setBuildings] = useState<DemoBuilding[]>(supabaseConfigured ? [] : demoBuildings)
  const [loading, setLoading] = useState(supabaseConfigured)
  const [error, setError] = useState('')
  // The latest list, for patching realtime changes into it.
  const buildingsRef = useRef(buildings)
  useEffect(() => { buildingsRef.current = buildings }, [buildings])

  async function refresh() {
    if (!supabaseConfigured) return
    try {
      const nextBuildings = await loadSharedDirectory()
      setBuildings(nextBuildings)
      setError('')
    } catch (loadError) {
      setError(friendlyErrorMessage(loadError, 'Something went wrong on our side.'))
    } finally {
      setLoading(false)
    }
  }

  function retry() {
    setLoading(true)
    void refresh()
  }

  // Anyone can read the directory, signed in or not.
  useEffect(() => {
    if (!supabaseConfigured) return
    void refresh()
    // Realtime events come in batches. Updated rows are patched in place; only
    // added or removed features, or rows we cannot place, reload the directory.
    return subscribeToSharedFeatureChanges(({ rows, needsReload }) => {
      if (needsReload) {
        void refresh()
        return
      }
      const next = applyFeatureRows(buildingsRef.current, rows)
      if (next === null) void refresh()
      else setBuildings(next)
    })
  }, [])

  return { buildings, loading, error, refresh, retry }
}

/**
 * Search text, selected access needs and the selected building. The selected
 * building lives in the URL (#/building/<id>), so it can be shared or
 * bookmarked and back and forward work.
 */
export function useBuildingSearch(buildings: DemoBuilding[], route: string, navigate: (route: string) => void) {
  const [searchText, setSearchText] = useState('')
  const [selectedNeeds, setSelectedNeeds] = useState<AccessNeed[]>([])

  // On narrow screens the profile sits below the list, so move focus to it
  // after a choice. Otherwise the change happens out of sight.
  const profileTitleRef = useRef<HTMLHeadingElement>(null)
  function selectBuilding(buildingId: string) {
    navigate(buildingRoute(buildingId))
    if (window.matchMedia('(max-width: 53.75em)').matches) {
      window.requestAnimationFrame(() => profileTitleRef.current?.focus())
    }
  }

  const { filteredBuildings, selectedBuilding, buildingNotFound } = filterBuildings(
    buildings,
    searchText,
    buildingIdFromRoute(route),
  )

  return {
    searchText,
    setSearchText,
    selectedNeeds,
    setSelectedNeeds,
    filteredBuildings,
    selectedBuilding,
    buildingNotFound,
    selectBuilding,
    profileTitleRef,
  }
}

/** True when the search text is part of the building's name, description or area. */
export function buildingMatchesSearch(building: DemoBuilding, searchText: string) {
  const normalizedSearch = searchText.trim().toLowerCase()
  if (!normalizedSearch) return true
  return [building.name, building.description, building.area].some((text) =>
    text.toLowerCase().includes(normalizedSearch),
  )
}

/**
 * Buildings that match the search, and which building the profile shows.
 *
 * The profile follows the selection, not the search: typing never changes the
 * building on screen. With nothing selected it shows the first building.
 * A selected id that no building has gives no building and buildingNotFound.
 */
export function filterBuildings(buildings: DemoBuilding[], searchText: string, selectedBuildingId: string | null) {
  const filteredBuildings = buildings.filter((building) => buildingMatchesSearch(building, searchText))
  const selectedBuilding = selectedBuildingId === null
    ? buildings[0] ?? null
    : buildings.find((building) => building.id === selectedBuildingId) ?? null
  const buildingNotFound = selectedBuildingId !== null && selectedBuilding === null && buildings.length > 0
  return { filteredBuildings, selectedBuilding, buildingNotFound }
}
