import type { ReactNode } from 'react';

export type ModuleIconName =
  | 'dashboard'
  | 'package'
  | 'warehouse'
  | 'package-check'
  | 'package-x'
  | 'alert-triangle'
  | 'truck'
  | 'calendar-clock'
  | 'chart'
  | 'clipboard-check'
  | 'users'
  | 'settings'
  | 'life-buoy';

const ICONS: Record<ModuleIconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="4.5" rx="1.5" />
      <rect x="13.5" y="10.5" width="7" height="10" rx="1.5" />
      <rect x="3.5" y="12.5" width="7" height="8" rx="1.5" />
    </>
  ),
  package: (
    <>
      <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
      <path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21m-4.2-15 8.4 4.5" />
    </>
  ),
  warehouse: (
    <>
      <path d="m3 10 9-6 9 6v10H3V10Z" />
      <path d="M7 20v-6h10v6M7 10h.01M12 10h.01M17 10h.01" />
    </>
  ),
  'package-check': (
    <>
      <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
      <path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21m-3.1-9.9 2.2 1.2m3.3 2.2 1.4 1.4 3-3" />
    </>
  ),
  'package-x': (
    <>
      <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
      <path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21m-1-8 3 3m0-3-3 3" />
    </>
  ),
  'alert-triangle': (
    <>
      <path d="M10.3 4.3 2.8 17.2A2 2 0 0 0 4.5 20h15a2 2 0 0 0 1.7-2.8L13.7 4.3a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4m0 3h.01" />
    </>
  ),
  truck: (
    <>
      <path d="M3 6h11v11H3zM14 10h4l3 3v4h-7" />
      <circle cx="7.5" cy="18" r="2" />
      <circle cx="17.5" cy="18" r="2" />
    </>
  ),
  'calendar-clock': (
    <>
      <rect x="3" y="5" width="13" height="15" rx="2" />
      <path d="M7 3v4m5-4v4M3 10h13m2 2v3l2 1" />
      <circle cx="18" cy="15" r="4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 19V5m0 14h17" />
      <path d="m7 15 4-4 3 2 6-7m-4 0h4v4" />
    </>
  ),
  'clipboard-check': (
    <>
      <rect x="5" y="5" width="14" height="16" rx="2" />
      <path d="M9 5V3h6v4H9zm-1 8 2.2 2.2L15.5 10" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0m1-9a3 3 0 1 0 0-6m1 10a5.5 5.5 0 0 1 4 5" />
    </>
  ),
  settings: (
    <>
      <path d="M12 3v2m0 14v2M3 12h2m14 0h2m-15.4-6.4 1.4 1.4m10 10 1.4 1.4m0-12.8-1.4 1.4m-10 10L6.6 20" />
      <circle cx="12" cy="12" r="4" />
    </>
  ),
  'life-buoy': (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="m5.6 5.6 3.6 3.6m5.6 5.6 3.6 3.6m0-12.8-3.6 3.6m-5.6 5.6-3.6 3.6" />
    </>
  ),
};

export default function ModuleIcon({
  name,
  size = 18,
  className,
}: {
  name: ModuleIconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name]}
    </svg>
  );
}
