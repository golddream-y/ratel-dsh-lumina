export function Glyph({ name }) {
  const paths = {
    language: 'M3 5h12M9 2v3m3 0c-.9 4.5-4.1 8.1-9 10m2-7c1.4 2.9 3.7 5 6 6m1 7 4.5-11L21 21m-7.2-4h5.4',
    chevron: 'm6 9 6 6 6-6',
    play: 'M7 4 20 12 7 20Z',
    pause: 'M8 5v14M16 5v14',
    reset: 'M4 5v6h6M4 11a8 8 0 1 1 2 7',
    moon: 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
    sun: 'M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    plus: 'M5 12h14M12 5v14',
    folder: 'M3 19V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 10h18',
    sample: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    minus: 'M5 12h14',
    check: 'M4 12l5 5L20 6',
    arrow: 'M5 12h14m-6-6 6 6-6 6',
    code: 'm7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16',
    lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    up: 'M12 20V4m-7 7 7-7 7 7',
  }
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function Choice({ names, value, update, label }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {names.map((name, i) => (
        <button key={name} aria-pressed={value === i} onClick={() => update(i)}>
          {name}
        </button>
      ))}
    </div>
  )
}
