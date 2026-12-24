import { Link as MuiLink } from "@mui/material";
import { GridRow, type GridRowProps } from "@mui/x-data-grid";
import { startMorph, useMorph } from "@yasserzakywafaa/client-core/web/motion";
import type { MouseEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

/** What a list hands to the page it opens, so its title is there before the data. */
export interface MorphLinkState {
  name?: string;
}

/** Opens a list item's page: the item grows into it. */
export const useMorphNavigate = () => {
  const navigate = useNavigate();
  return (path: string, state: MorphLinkState) =>
    startMorph(path, () => navigate(path, { state }));
};

/** A DataGrid `row` slot: the row grows into the page at `getPath(rowId)`. Create it outside the component. */
export const createMorphRow = (getPath: (id: string) => string) => {
  const MorphRow = (props: GridRowProps) => {
    const morph = useMorph(getPath(String(props.rowId)));
    return <GridRow {...props} style={{ ...props.style, ...morph("card") }} />;
  };
  return MorphRow;
};

/**
 * The name in a list's first column: a real link, whose text becomes the page's title.
 * Pass the cell's `tabIndex`, so Tab goes through the grid as one stop.
 */
export const MorphNameLink = ({ to, name, tabIndex }: { to: string; name: string; tabIndex: 0 | -1 }) => {
  const morph = useMorph(to);
  const morphNavigate = useMorphNavigate();

  const handleClick = (event: MouseEvent) => {
    // A new tab or window, or a download: the browser's job.
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    morphNavigate(to, { name });
  };

  return (
    <MuiLink
      component={Link}
      to={to}
      onClick={handleClick}
      tabIndex={tabIndex}
      variant="body2"
      underline="hover"
      color="text.primary"
      sx={{ fontWeight: "medium", width: "fit-content" }}
      style={morph("title")}
    >
      {name}
    </MuiLink>
  );
};
