import { useEffect, useRef, useState } from 'react'
import { demoBuildings, type DemoBuilding } from '../data/buildings'
import type { AccessNeed } from '../data/features'
import { loadSharedDirectory, subscribeToSharedFeatureChanges } from '../lib/entryAtlasData'
import { friendlyErrorMessage } from '../lib/friendlyError'
import { supabaseConfigured } from '../lib/supabaseClient'

/** The building list: the shared directory, or demo data in demo mode. Anyone can read it. */
export function useDirectory() {
  const [buildings, setBuildings] = useState<DemoBuilding[]>(supabaseConfigured ? [] : demoBuildings)
  const [loading, setLoading] = useState(supabaseConfigured)
  const [error, setError] = useState('')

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
    return subscribeToSharedFeatureChanges(() => { void refresh() })
  }, [])

  return { buildings, loading, error, refresh, retry }
}

/** Search text, selected access needs and the selected building. */
export function useBuildingSearch(buildings: DemoBuilding[]) {
  const [searchText, setSearchText] = useState('')
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(
    demoBuildings[0]?.id ?? null,
  )
  const [selectedNeeds, setSelectedNeeds] = useState<AccessNeed[]>([])

  // On narrow screens the profile sits below the list, so move focus to it
  // after a choice. Otherwise the change happens out of sight.
  const profileTitleRef = useRef<HTMLHeadingElement>(null)
  function selectBuilding(buildingId: string) {
    setSelectedBuildingId(buildingId)
    if (window.matchMedia('(max-width: 53.75em)').matches) {
      window.requestAnimationFrame(() => profileTitleRef.current?.focus())
    }
  }

  const { filteredBuildings, selectedBuilding } = filterBuildings(buildings, searchText, selectedBuildingId)

  return {
    searchText,
    setSearchText,
    selectedNeeds,
    setSelectedNeeds,
    filteredBuildings,
    selectedBuilding,
    selectBuilding,
    profileTitleRef,
  }
}

/** Buildings whose name matches the search, and which of them the profile shows. */
export function filterBuildings(buildings: DemoBuilding[], searchText: string, selectedBuildingId: string | null) {
  const normalizedSearch = searchText.trim().toLowerCase()
  const filteredBuildings = buildings.filter((building) =>
    building.name.toLowerCase().includes(normalizedSearch),
  )
  const selectedBuilding =
    filteredBuildings.find((building) => building.id === selectedBuildingId) ??
    filteredBuildings[0] ??
    null
  return { filteredBuildings, selectedBuilding }
}
