import type { NavigationId } from './navigation'

const paths: Record<NavigationId, string> = {
  projects:
    'M3 6.2A1.7 1.7 0 0 1 4.7 4.5h3.5l1.6 1.8h5.5A1.7 1.7 0 0 1 17 8v6.8a1.7 1.7 0 0 1-1.7 1.7H4.7A1.7 1.7 0 0 1 3 14.8Z',
  roles:
    'M10 3.2v2 M5.2 7.2h9.6a1.8 1.8 0 0 1 1.8 1.8v5.2a1.8 1.8 0 0 1-1.8 1.8H5.2a1.8 1.8 0 0 1-1.8-1.8V9a1.8 1.8 0 0 1 1.8-1.8Z M7.7 11.2v.6 M12.3 11.2v.6 M7.8 13.8h4.4',
  teams:
    'M7.5 9.5a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z M2.8 16.5v-1.2a3.8 3.8 0 0 1 3.8-3.6h1.8a3.8 3.8 0 0 1 3.8 3.6v1.2 M13.4 4.7a2.3 2.3 0 0 1 0 4.4 M14.8 12a3.3 3.3 0 0 1 2.5 3.2v1.3',
  attention:
    'M4 11.5 5.6 5a1.6 1.6 0 0 1 1.6-1.2h5.6A1.6 1.6 0 0 1 14.4 5l1.6 6.5v3.3a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 14.8Z M4 11.5h3.4l.9 1.7h3.4l.9-1.7H16',
  schedules: 'M10 6.2V10l2.7 1.7 M16.6 10a6.6 6.6 0 1 1-13.2 0 6.6 6.6 0 0 1 13.2 0Z',
  skills: 'M10 3 12 8l5 2-5 2-2 5-2-5-5-2 5-2 2-5Z',
  settings:
    'M10 7.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Z M10 3.2v1.4 M10 15.4v1.4 M4.6 6.8l1.2.7 M14.2 12.5l1.2.7 M4.6 13.2l1.2-.7 M14.2 7.5l1.2-.7 M15.6 10a5.6 5.6 0 1 1-11.2 0 5.6 5.6 0 0 1 11.2 0Z',
}

export const NavigationIcon = ({ name }: { name: NavigationId }) => (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path
      d={paths[name]}
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
