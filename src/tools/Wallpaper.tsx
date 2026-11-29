/**
 * Wallpaper desktop Tools: matahari + tiga lapis bukit, bentuk meniru desktop cutefish,
 * warna dari palet Cassandra (variabel di tools.css).
 */
export function Wallpaper() {
  return (
    <div className="tools-wallpaper" aria-hidden>
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        <circle className="tw-sun" cx="1130" cy="250" r="112" />
        <path className="tw-hill-3" d="M0 560 C 220 470 420 470 640 540 S 1080 610 1440 470 V 900 H 0 Z" />
        <path className="tw-hill-2" d="M0 650 C 260 590 520 600 760 660 S 1180 720 1440 620 V 900 H 0 Z" />
        <path className="tw-hill-1" d="M0 760 C 300 700 560 720 820 770 S 1220 820 1440 740 V 900 H 0 Z" />
      </svg>
    </div>
  );
}
