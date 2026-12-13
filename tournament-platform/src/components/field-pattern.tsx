/**
 * A slow-moving background of playing-surface markings: a football centre circle and box, a basketball key and
 * three-point arc, netball thirds, rugby 22 and try lines, a volleyball court. Two layers drift at different speeds.
 * Pure SVG and CSS; it stands still for anyone who asks for reduced motion.
 */
const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 1.2 } as const;

function Tile() {
  return (
    <g {...STROKE}>
      {/* football: halfway line, centre circle, penalty box and D */}
      <line x1="0" y1="200" x2="400" y2="200" /><circle cx="200" cy="200" r="60" /><circle cx="200" cy="200" r="2" fill="currentColor" />
      <rect x="120" y="0" width="160" height="70" /><path d="M165 70 a40 40 0 0 0 70 0" />
      {/* basketball: key and three-point arc */}
      <rect x="520" y="300" width="90" height="120" /><circle cx="565" cy="300" r="45" /><path d="M450 420 v-40 a115 115 0 0 1 230 0 v40" />
      {/* netball thirds */}
      <line x1="430" y1="40" x2="760" y2="40" /><line x1="430" y1="150" x2="760" y2="150" /><path d="M560 40 a45 45 0 0 0 90 0" />
      {/* rugby: try line, 22, posts */}
      <line x1="40" y1="300" x2="40" y2="560" /><line x1="140" y1="300" x2="140" y2="560" strokeDasharray="6 8" /><path d="M30 410 h20 M30 450 h20 M40 410 v-30 M40 450 v30" />
      {/* volleyball: court with attack lines */}
      <rect x="250" y="470" width="300" height="150" /><line x1="400" y1="470" x2="400" y2="620" /><line x1="350" y1="470" x2="350" y2="620" strokeDasharray="4 6" /><line x1="450" y1="470" x2="450" y2="620" strokeDasharray="4 6" />
    </g>
  );
}

export function FieldPattern({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`gsn-field pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}>
      <svg className="gsn-field-a absolute inset-0 h-[200%] w-[200%]" xmlns="http://www.w3.org/2000/svg">
        <defs><pattern id="gsn-field-a" width="800" height="640" patternUnits="userSpaceOnUse"><Tile /></pattern></defs>
        <rect width="100%" height="100%" fill="url(#gsn-field-a)" />
      </svg>
      <svg className="gsn-field-b absolute inset-0 h-[200%] w-[200%]" xmlns="http://www.w3.org/2000/svg">
        <defs><pattern id="gsn-field-b" width="800" height="640" patternUnits="userSpaceOnUse" patternTransform="scale(1.7) rotate(-8)"><Tile /></pattern></defs>
        <rect width="100%" height="100%" fill="url(#gsn-field-b)" />
      </svg>
    </div>
  );
}
