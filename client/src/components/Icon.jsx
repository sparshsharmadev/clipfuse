import React from 'react';

const paths = {
  logo: <><path d="M10 5H5v14h5M14 5h5v14h-5" /><path d="m10 9 5 3-5 3Z" /></>,
  edit: <><path d="M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" /><path d="m17 4 3 3m-10 7 1-4 7-7a2 2 0 0 1 3 3l-7 7Z" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  settings: <><path d="M4 6h6m4 0h6M4 12h10m4 0h2M4 18h2m4 0h10" /><circle cx="12" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="8" cy="18" r="2" /></>,
  collapseSidebar: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16m7-11-3 3 3 3" /></>,
  expandSidebar: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16m4-11 3 3-3 3" /></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  northeast: <path d="M6 18 18 6M8 6h10v10" />,
  plus: <path d="M12 5v14M5 12h14" />,
  video: <><rect x="3" y="6" width="18" height="12" rx="2"/><path d="m10 9 5 3-5 3z" /></>,
  play: <path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none" />,
  pause: <><path d="M9 5v14M15 5v14" /></>,
  previousFrame: <path d="M6 5v14m12-13-8 6 8 6z" />,
  nextFrame: <path d="M18 5v14M6 6l8 6-8 6z" />,
  expand: <path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" />,
  check: <path d="m5 12 4 4L19 6" />,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01" /></>,
  download: <path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" />,
  search: <><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5" /></>,
  back: <path d="M19 12H5m6-6-6 6 6 6" />,
};

export default function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
