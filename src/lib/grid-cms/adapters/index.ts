/**
 * src/lib/grid-cms/adapters/index.ts
 *
 * Public surface of the grid-cms adapter layer.
 *
 * React Grid Layout is not installed. The concrete adapter exported here uses
 * local RGL-like types only and must be imported only by editor-only code.
 * The public renderer and canonical schema must never import this layer.
 */
export {
  applyRglLayoutToSection,
  fromRglItem,
  fromRglLayout,
  rglAdapter,
  toRglItem,
  toRglLayout,
} from "./rgl-adapter";

export type {
  RglAdapterContract,
  RglLayout,
  RglLayoutItem,
  RglResponsiveLayouts,
} from "./rgl-types";
