import { Box } from "@mui/material";

interface ErrorIllustrationProps {
  /** "page": the full scene; "section": just the gears, inline with text. */
  variant?: "page" | "section";
}

/**
 * A page being put back together: a crane lowers the missing block into a
 * browser window while gears turn. Drawn from the theme (primary, divider,
 * text.disabled, background.paper), so each brand gets its own colours.
 * Hovering speeds the gears up; motion stops for prefers-reduced-motion.
 */
export const ErrorIllustration = ({
  variant = "page",
}: ErrorIllustrationProps) => {
  const gears = (
    <>
      <g className="ef-gear ef-gear--big">
        <Gear cx={0} cy={0} r={22} teeth={10} />
        <circle className="ef-surface" r={7} />
      </g>
      <g className="ef-gear ef-gear--small" transform="translate(30 -26)">
        <g className="ef-spin-back">
          <Gear cx={0} cy={0} r={13} teeth={8} muted />
          <circle className="ef-surface" r={4} />
        </g>
      </g>
    </>
  );

  return (
    <Box
      component="svg"
      aria-hidden
      focusable="false"
      viewBox={variant === "page" ? "0 0 320 220" : "-24 -42 70 66"}
      sx={(theme) => ({
        display: "block",
        width: variant === "page" ? { xs: 260, sm: 320 } : 40,
        height: "auto",
        overflow: "visible",
        "& .ef-accent": { fill: theme.vars.palette.primary.main },
        "& .ef-muted": { fill: theme.vars.palette.text.disabled },
        "& .ef-line": { stroke: theme.vars.palette.divider },
        "& .ef-bar": { fill: theme.vars.palette.divider },
        "& .ef-surface": { fill: theme.vars.palette.background.paper },
        "& .ef-slot": { stroke: theme.vars.palette.primary.main },

        "@keyframes ef-spin": { to: { transform: "rotate(360deg)" } },
        "@keyframes ef-spin-back": { to: { transform: "rotate(-360deg)" } },
        "@keyframes ef-lower": {
          "0%, 15%": { transform: "translateY(-34px)" },
          "55%, 80%": { transform: "translateY(0)" },
          "100%": { transform: "translateY(-34px)" },
        },
        "@keyframes ef-cable": {
          "0%, 15%": { transform: "scaleY(0.68)" },
          "55%, 80%": { transform: "scaleY(1)" },
          "100%": { transform: "scaleY(0.68)" },
        },
        "@keyframes ef-twinkle": {
          "0%, 100%": { opacity: 0.2, transform: "scale(0.6)" },
          "50%": { opacity: 1, transform: "scale(1)" },
        },

        "& .ef-gear--big": { animation: "ef-spin 6s linear infinite" },
        "& .ef-spin-back": { animation: "ef-spin-back 4s linear infinite" },
        "&:hover .ef-gear--big": { animationDuration: "1.5s" },
        "&:hover .ef-spin-back": { animationDuration: "1s" },
        "& .ef-block": { animation: "ef-lower 4s ease-in-out infinite" },
        "& .ef-cable": {
          stroke: theme.vars.palette.text.disabled,
          transformOrigin: "top",
          transformBox: "fill-box",
          animation: "ef-cable 4s ease-in-out infinite",
        },
        "& .ef-sparkle": {
          transformOrigin: "center",
          transformBox: "fill-box",
          animation: "ef-twinkle 2.4s ease-in-out infinite",
        },
        "& .ef-sparkle:nth-of-type(2)": { animationDelay: "0.8s" },
        "& .ef-sparkle:nth-of-type(3)": { animationDelay: "1.6s" },
        "& .ef-gear, & .ef-spin-back": {
          transformOrigin: "center",
          transformBox: "fill-box",
        },

        "@media (prefers-reduced-motion: reduce)": {
          "& *": { animation: "none !important" },
        },
      })}
    >
      {variant === "section" ? (
        gears
      ) : (
        <>
          {/* Browser window */}
          <rect
            className="ef-surface ef-line"
            x="20"
            y="40"
            width="210"
            height="160"
            rx="12"
            strokeWidth="2"
          />
          <line
            className="ef-line"
            x1="20"
            y1="66"
            x2="230"
            y2="66"
            strokeWidth="2"
          />
          <circle className="ef-muted" cx="36" cy="53" r="4" />
          <circle className="ef-muted" cx="50" cy="53" r="4" />
          <circle className="ef-muted" cx="64" cy="53" r="4" />
          <rect className="ef-bar" x="38" y="82" width="120" height="8" rx="4" />
          <rect className="ef-bar" x="38" y="98" width="80" height="8" rx="4" />

          {/* Blocks in place, and the slot for the missing one */}
          <rect className="ef-accent" x="38" y="122" width="56" height="56" rx="8" />
          <rect
            className="ef-accent"
            x="102"
            y="122"
            width="56"
            height="56"
            rx="8"
            opacity="0.55"
          />
          <rect
            className="ef-slot"
            x="166"
            y="122"
            width="48"
            height="56"
            rx="8"
            fill="none"
            strokeWidth="2"
            strokeDasharray="6 5"
          />

          {/* Crane */}
          <rect className="ef-muted" x="262" y="14" width="8" height="186" rx="2" />
          <rect className="ef-muted" x="176" y="10" width="112" height="8" rx="2" />
          <line
            className="ef-cable"
            x1="190"
            y1="18"
            x2="190"
            y2="124"
            strokeWidth="2"
          />
          <g className="ef-block">
            <rect className="ef-accent" x="170" y="124" width="40" height="48" rx="6" />
          </g>

          {/* Sparkles */}
          <g>
            <Sparkle x={14} y={22} />
            <Sparkle x={146} y={24} size={6} />
            <Sparkle x={300} y={96} size={7} />
          </g>

          {/* Gears */}
          <g transform="translate(262 182)">{gears}</g>
        </>
      )}
    </Box>
  );
};

/** A gear: a disc with square teeth round it. */
const Gear = ({
  cx,
  cy,
  r,
  teeth,
  muted = false,
}: {
  cx: number;
  cy: number;
  r: number;
  teeth: number;
  muted?: boolean;
}) => {
  const tooth = r * 0.36;
  return (
    <g className={muted ? "ef-muted" : "ef-accent"}>
      <circle cx={cx} cy={cy} r={r * 0.82} />
      {Array.from({ length: teeth }, (_, i) => (
        <rect
          key={i}
          x={cx - tooth / 2}
          y={cy - r}
          width={tooth}
          height={tooth}
          rx={1}
          transform={`rotate(${(360 / teeth) * i} ${cx} ${cy})`}
        />
      ))}
    </g>
  );
};

/** A four-point star. */
const Sparkle = ({ x, y, size = 9 }: { x: number; y: number; size?: number }) => (
  <path
    className="ef-sparkle ef-accent"
    d={`M${x} ${y - size} Q${x} ${y} ${x + size} ${y} Q${x} ${y} ${x} ${y + size} Q${x} ${y} ${x - size} ${y} Q${x} ${y} ${x} ${y - size}Z`}
  />
);
