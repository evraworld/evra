export type EvieMood = "wink" | "idle" | "happy" | "look" | "wow";

const INK = "#1a1230";
const Open = ({ cx, cy, look, big }: { cx: number; cy: number; look?: boolean; big?: boolean }) => (
  <g>
    <ellipse cx={cx} cy={cy} rx={big ? 18 : 16} ry={big ? 25 : 22.5} fill={INK} transform={`rotate(10 ${cx} ${cy})`} />
    <ellipse cx={cx + (look ? 6 : 3)} cy={cy - (look ? 13 : 11)} rx="5" ry="7.5" fill="#fff" transform={`rotate(10 ${cx} ${cy})`} />
  </g>
);

// Evie, the EVRA ghost. The body is the brand artwork; her face is drawn here so it can react.
export function Evie({ mood = "idle", size }: { mood?: EvieMood; size?: number }) {
  const both = mood !== "wink" && mood !== "happy";
  return (
    <span className="ev-evie" aria-hidden style={size ? { ["--evie" as string]: `${size}px` } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/company/evie-body.svg" alt="" />
      <svg viewBox="0 0 400 400" key={mood} className="ev-evie-face">
        <g className="ev-evie-eyes">
          {mood !== "happy" && <Open cx={160} cy={129} look={mood === "look"} big={mood === "wow"} />}
          {both && <Open cx={240} cy={133} look={mood === "look"} big={mood === "wow"} />}
        </g>
        <g fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round" strokeWidth="7">
          {mood === "wink" && <path d="M254 123 Q238 129 227 135 Q242 139 258 145" />}
          {mood === "happy" && <path d="M144 134 Q160 112 176 134 M224 137 Q240 115 256 137" />}
          {mood === "wow" ? <ellipse cx="200" cy="160" rx="7" ry="9" fill={INK} strokeWidth="0" /> : <path d={mood === "happy" ? "M180 150 Q200 174 220 151" : "M186 151 Q200 164 214 150"} strokeWidth="5.5" />}
        </g>
      </svg>
    </span>
  );
}
