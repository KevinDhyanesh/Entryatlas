import { pageCount, reportPageSize } from '../lib/reportPages'

type PagerProps = {
  // Names the list, for example "Pending reports pages".
  label: string
  page: number
  total: number
  onChange: (page: number) => void
}

/** Previous and next page buttons for a paged list. Shows nothing when everything fits on one page. */
export function Pager({ label, page, total, onChange }: PagerProps) {
  const pages = pageCount(total)
  if (pages <= 1) return null
  const first = page * reportPageSize + 1
  const last = Math.min(total, (page + 1) * reportPageSize)
  return (
    <nav className="pager" aria-label={label}>
      <p className="pager-status">Showing {first} to {last} of {total}</p>
      <div className="pager-buttons">
        <button className="button" type="button" disabled={page === 0} onClick={() => onChange(page - 1)}>Previous page</button>
        <button className="button" type="button" disabled={page >= pages - 1} onClick={() => onChange(page + 1)}>Next page</button>
      </div>
    </nav>
  )
}
