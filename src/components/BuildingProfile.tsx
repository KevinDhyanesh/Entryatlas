import { IconMapPin } from '@tabler/icons-react'
import type { Ref } from 'react'
import type { DemoBuilding, DemoFeature } from '../data/buildings'
import type { NewReport } from '../lib/demoReports'
import { avifPath } from '../lib/images'
import { EntranceSection } from './EntranceSection'
import { StatusLegend } from './StatusLegend'

type BuildingProfileProps = {
  building: DemoBuilding | null
  // The URL named a building that the directory does not have.
  notFound?: boolean
  titleRef: Ref<HTMLHeadingElement>
  canSuggest: boolean
  authReady: boolean
  displayFeature: (buildingId: string, entranceId: string, feature: DemoFeature) => DemoFeature
  onNavigate: (route: string) => void
  onSubmitReport: (buildingId: string, entranceId: string, report: NewReport) => Promise<void>
}

export function BuildingProfile({
  building,
  notFound = false,
  titleRef,
  canSuggest,
  authReady,
  displayFeature,
  onNavigate,
  onSubmitReport,
}: BuildingProfileProps) {
  const imageAvif = building ? avifPath(building.imagePath) : null
  return (
    <section className="profile-pane" aria-labelledby="profile-title">
      {building ? (
        <>
          <div className="profile-heading profile-reveal" key={`heading-${building.id}`}>
            <p className="eyebrow"><IconMapPin aria-hidden="true" size={16} stroke={1.75} />{building.area}</p>
            <h2 id="profile-title" ref={titleRef} tabIndex={-1}>{building.name}</h2>
            <p className="profile-area">{building.description}</p>
          </div>
          {building.imagePath && (
            <figure className="profile-image-figure">
              <picture key={building.id}>
                {imageAvif && <source srcSet={imageAvif} type="image/avif" />}
                <img
                  className="profile-image profile-reveal"
                  src={building.imagePath}
                  alt={`Illustration of ${building.name} exterior`}
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            </figure>
          )}

          {building.entrances.length > 0 && <StatusLegend />}

          {building.entrances.length === 0 ? (
            <div className="empty-state empty-state--inline" role="status">
              <p className="empty-state-title">No entrance details yet</p>
              <p>Nothing has been recorded for this building. This is missing information, not a judgment about access.</p>
            </div>
          ) : (
            building.entrances.map((entrance) => (
              <EntranceSection
                key={entrance.id}
                entrance={entrance}
                canSuggest={canSuggest}
                authReady={authReady}
                displayFeature={(feature) => displayFeature(building.id, entrance.id, feature)}
                onNavigate={onNavigate}
                onSubmitReport={(report) => onSubmitReport(building.id, entrance.id, report)}
              />
            ))
          )}
        </>
      ) : notFound ? (
        <div className="profile-empty-state">
          <h2 id="profile-title" ref={titleRef} tabIndex={-1}>Building not found</h2>
          <p>This link names a building that is not in the directory. Pick a building from the list to see its entrances.</p>
        </div>
      ) : (
        <div className="profile-empty-state">
          <h2 id="profile-title">Choose a building</h2>
          <p>Pick a building from the list to see its entrances.</p>
        </div>
      )}
    </section>
  )
}
