declare module "@svg-maps/thailand" {
  export interface SvgMapLocation {
    id: string;
    name: string;
    path: string;
  }

  export interface SvgMap {
    label: string;
    viewBox: string;
    locations: SvgMapLocation[];
  }

  const thailandMap: SvgMap;
  export default thailandMap;
}
