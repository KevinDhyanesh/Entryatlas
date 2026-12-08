import { EvidenceMark } from './EvidenceMark'

/**
 * What Verified, Reported and Unknown mean. It is core information, so it is
 * always on screen rather than hidden in a hover tooltip that touch and
 * keyboard users cannot reliably open or dismiss.
 */
export function StatusLegend({ headingId = 'status-legend-title' }: { headingId?: string }) {
  return (
    <section className="status-legend" aria-labelledby={headingId}>
      <h3 id={headingId} className="status-legend-title">What the labels mean</h3>
      <ul>
        <li><EvidenceMark status="verified" /><span>A reviewer checked it and recorded when.</span></li>
        <li><EvidenceMark status="reported" /><span>Someone shared it. Nobody has checked it yet.</span></li>
        <li><EvidenceMark status="unknown" /><span>No reliable information. This does not mean yes or no.</span></li>
      </ul>
    </section>
  )
}
