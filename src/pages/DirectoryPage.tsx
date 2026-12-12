import { IconSearch } from '@tabler/icons-react'
import type { Ref } from 'react'
import { BuildingList } from '../components/BuildingList'
import { BuildingProfile } from '../components/BuildingProfile'
import { NeedsSelector } from '../components/NeedsSelector'
import type { DemoBuilding, DemoFeature } from '../data/buildings'
import type { AccessNeed } from '../data/features'
import type { NewReport } from '../lib/demoReports'

type DirectoryPageProps = {
  demoMode: boolean
  buildings: DemoBuilding[]
  loading: boolean
  loadError: string
  onRetry: () => void
  searchText: string
  onSearchChange: (text: string) => void
  selectedNeeds: AccessNeed[]
  onNeedsChange: (needs: AccessNeed[]) => void
  filteredBuildings: DemoBuilding[]
  selectedBuilding: DemoBuilding | null
  buildingNotFound?: boolean
  onSelectBuilding: (buildingId: string) => void
  profileTitleRef: Ref<HTMLHeadingElement>
  canSuggest: boolean
  authReady: boolean
  displayFeature: (buildingId: string, entranceId: string, feature: DemoFeature) => DemoFeature
  onNavigate: (route: string) => void
  onSubmitReport: (buildingId: string, entranceId: string, report: NewReport) => Promise<void>
}

export function DirectoryPage({
  demoMode,
  buildings,
  loading,
  loadError,
  onRetry,
  searchText,
  onSearchChange,
  selectedNeeds,
  onNeedsChange,
  filteredBuildings,
  selectedBuilding,
  buildingNotFound = false,
  onSelectBuilding,
  profileTitleRef,
  canSuggest,
  authReady,
  displayFeature,
  onNavigate,
  onSubmitReport,
}: DirectoryPageProps) {
  return (
    <>
      <section className="intro-tools" aria-label="Find entrance information">
        <div className="intro-copy-block">
          <p className="eyebrow">Cedar Bay University</p>
          <h1>Know the entrance before you arrive</h1>
          <p className="intro-copy">Steps, ramps, doors and lifts at each building entrance, and how sure we are about each one.</p>
        </div>
        <div className="directory-controls">
          <label className="search-box" htmlFor="building-search">
            <IconSearch aria-hidden="true" size={20} stroke={1.75} />
            <span className="visually-hidden">Search buildings by name, use or area</span>
            <input
              id="building-search"
              type="search"
              value={searchText}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search by building, use or area"
            />
          </label>
          <NeedsSelector selectedNeeds={selectedNeeds} onChange={onNeedsChange} />
        </div>
      </section>

      {(!demoMode || loadError) && (
        <div className={`connection-note${loadError ? ' connection-note--error' : ''}`} role={loadError ? 'alert' : 'status'}>
          {loadError
            ? <>The shared directory could not be loaded. {loadError} <button className="link-button" type="button" onClick={onRetry}>Try again</button></>
            : loading
              ? 'Loading shared entrance information…'
              : 'Shared directory. Reports a reviewer accepts update this information for everyone.'}
        </div>
      )}
      {demoMode && (
        <div className="connection-note" role="status">
          Demo mode. Reports and reviewer decisions are saved only in this browser. Open the reviewer inbox from the header to try a review.
        </div>
      )}

      <div className="workspace">
        <aside className="directory-pane" aria-labelledby="buildings-title">
          <BuildingList
            buildings={buildings}
            filteredBuildings={filteredBuildings}
            selectedBuildingId={selectedBuilding?.id ?? null}
            selectedNeeds={selectedNeeds}
            loading={loading}
            searchText={searchText}
            displayFeature={displayFeature}
            onSelect={onSelectBuilding}
            onClearSearch={() => onSearchChange('')}
          />
        </aside>

        <BuildingProfile
          building={selectedBuilding}
          notFound={buildingNotFound}
          titleRef={profileTitleRef}
          canSuggest={canSuggest}
          authReady={authReady}
          displayFeature={displayFeature}
          onNavigate={onNavigate}
          onSubmitReport={onSubmitReport}
        />
      </div>
    </>
  )
}
