import { IconChevronRight } from '@tabler/icons-react'
import type { DemoBuilding, DemoFeature } from '../data/buildings'
import { featureLabel, needFeatureKey, type AccessNeed } from '../data/features'
import { buildingNeedEvidence } from '../lib/needEvidence'
import { BuildingIcon } from './BuildingIcon'

type BuildingListProps = {
  buildings: DemoBuilding[]
  filteredBuildings: DemoBuilding[]
  selectedBuildingId: string | null
  selectedNeeds: AccessNeed[]
  loading: boolean
  searchText: string
  displayFeature: (buildingId: string, entranceId: string, feature: DemoFeature) => DemoFeature
  onSelect: (buildingId: string) => void
  onClearSearch: () => void
}

export function BuildingList({
  buildings,
  filteredBuildings,
  selectedBuildingId,
  selectedNeeds,
  loading,
  searchText,
  displayFeature,
  onSelect,
  onClearSearch,
}: BuildingListProps) {
  return (
    <section className="building-directory" aria-labelledby="buildings-title">
      <div className="directory-heading">
        <h2 id="buildings-title">Buildings</h2>
        <span className="count">{filteredBuildings.length}<span className="visually-hidden"> shown</span></span>
      </div>

      {loading && buildings.length === 0 ? (
        <ul className="building-list" aria-busy="true" aria-label="Loading buildings">
          {[0, 1, 2, 3, 4].map((index) => (
            <li className="building-list-item building-list-item--loading" key={index} aria-hidden="true">
              <span className="skeleton skeleton--icon" />
              <span className="skeleton-lines"><span className="skeleton" /><span className="skeleton skeleton--short" /></span>
            </li>
          ))}
        </ul>
      ) : filteredBuildings.length > 0 ? (
        <ul className="building-list">
          {filteredBuildings.map((building) => (
            <li className="building-list-item" key={building.id}>
              <button
                type="button"
                className="building-row"
                aria-pressed={selectedBuildingId === building.id}
                onClick={() => onSelect(building.id)}
              >
                <BuildingIcon className="building-symbol" name={building.icon} />
                <span className="building-row-copy">
                  <span className="building-row-name">{building.name}</span>
                  <span className="building-row-area">{building.description}</span>
                </span>
                <IconChevronRight className="building-arrow" aria-hidden="true" size={18} stroke={1.75} />
              </button>

              {selectedNeeds.length > 0 && (
                <div className="need-evidence-list" role="group" aria-label={`Information for ${building.name}`}>
                  {selectedNeeds.map((need) => (
                    <p className="need-evidence-row" key={need}>
                      <strong>{featureLabel(needFeatureKey(need))}</strong>
                      <span>{buildingNeedEvidence(building, need, (entranceId, feature) => displayFeature(building.id, entranceId, feature))}</span>
                    </p>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty-state" role="status">
          {buildings.length === 0 ? (
            <>
              <p className="empty-state-title">No buildings yet</p>
              <p>Buildings will appear here once they are added to the shared directory.</p>
            </>
          ) : (
            <>
              <p className="empty-state-title">No building matches “{searchText.trim()}”</p>
              <p>Check the spelling, or search for part of a building's name, what it is used for, or its area.</p>
              <button className="button" type="button" onClick={onClearSearch}>
                Clear search
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
