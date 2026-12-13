export type House = {
  w: number; d: number; h: number; floors: number; roof: 'gable' | 'hip' | 'flat'; roofH: number;
  body: string; roofColor: string; chimney: boolean; doorSide: number; fence: boolean; trees: number; treeSeed: number; mailbox: boolean;
};
export type Lot = {n: number; block: number; li: number; x: number; z: number; door: [number, number]; slot: [number, number]; facing: number; house: House};
export type Lamp = {id: number; block: number; x: number; z: number; nearLots: number[]};
export type Tree = {x: number; z: number; s: number; kind: 'round' | 'cone'; hue: number};
export type Block = {bx: number; bz: number; ring: number; x: number; z: number; index: number};
export type City = {
  seed: number; rings: number; residents: number; capacity: number;
  blocks: Block[]; lots: Lot[]; lamps: Lamp[]; trees: Tree[];
  bounds: {minX: number; maxX: number; minZ: number; maxZ: number};
};
export type Resident = {
  n: number; pseudo: string; metier?: string | null; couleur?: string | null; date?: string; episode: number | null;
  look?: Record<string, unknown> | null; source?: string;
};
