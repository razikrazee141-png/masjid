/** Greeting banner with an original masjid skyline drawn as vector art. */
export function MasjidBanner({ name, place }: { name: string; place: string }) {
  return (
    <div className="relative h-36 overflow-hidden rounded-2xl bg-linear-to-br from-teal-800 via-teal-700 to-teal-500 text-white shadow-[0_4px_14px_rgb(15_90_85/0.25)]">
      <svg
        viewBox="0 0 360 144"
        preserveAspectRatio="xMaxYMax meet"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <circle cx="292" cy="58" r="52" fill="#fff" opacity=".12" />
        <circle cx="292" cy="58" r="36" fill="#fff" opacity=".12" />
        {/* Far skyline */}
        <g fill="#fff" opacity=".16">
          <path d="M176 144v-40c0-12 14-17 14-27 0 10 14 15 14 27v40Z" />
          <path d="M340 144V92c0-12 13-17 13-27 0 10 13 15 13 27v52Z" />
        </g>
        {/* Minarets */}
        <g fill="#e6fffb">
          <path d="M222 144V62h-3v-5h4V44l5-10 5 10v13h4v5h-3v82Z" />
          <path d="M350 144V62h-3v-5h4V44l5-10 5 10v13h4v5h-3v82Z" opacity=".85" />
        </g>
        {/* Main dome and hall */}
        <path
          d="M292 36c22 15 36 27 36 45 0 5-1 9-3 13h-66c-2-4-3-8-3-13 0-18 14-30 36-45Z"
          fill="#fff"
        />
        <path d="M291 25h2v13h-2z" fill="#fcd34d" />
        <path d="M296 13a7 7 0 1 0 2 11 5.6 5.6 0 1 1-2-11Z" fill="#fcd34d" />
        <path d="M246 94h92v50h-92z" fill="#f0fdfa" />
        <path d="M246 94h92v4h-92z" fill="#99f6e4" />
        <g fill="#0f766e">
          <path d="M280 144v-22c0-8 12-12 12-18 0 6 12 10 12 18v22Z" />
          <path d="M256 134v-14c0-5 6-7 6-11 0 4 6 6 6 11v14ZM316 134v-14c0-5 6-7 6-11 0 4 6 6 6 11v14Z" opacity=".75" />
        </g>
      </svg>
      <div className="relative flex h-full max-w-[58%] flex-col justify-center pl-5">
        <p className="text-xl font-bold leading-tight text-balance">{name}</p>
        <p className="mt-1 text-sm text-teal-50">{place}</p>
      </div>
    </div>
  );
}
