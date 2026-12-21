export interface VisualRegionGeometryInput {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface VisualRegionPercentBox {
  left: number;
  top: number;
  width: number;
  height: number;
}
export interface VisualRegionDisplayRect {
  left: number;
  top: number;
  width: number;
  height: number;
}
export function visualRegionPercentBox(region: VisualRegionGeometryInput | null | undefined): VisualRegionPercentBox | null;
export function visualRegionDisplayRect(region: VisualRegionGeometryInput | null | undefined, displayWidth: number, displayHeight: number): VisualRegionDisplayRect | null;
