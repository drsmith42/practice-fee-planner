export interface SnapshotColor {
  name: string;
  dot: string;
  text: string;
  bg: string;
  border: string;
  strongBg: string;
}

export const SNAPSHOT_PALETTE: readonly SnapshotColor[] = [
  {
    name: 'Blue',
    dot: '#1D4ED8',
    text: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    strongBg: '#DBEAFE',
  },
  {
    name: 'Emerald',
    dot: '#047857',
    text: '#047857',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    strongBg: '#D1FAE5',
  },
  {
    name: 'Amber',
    dot: '#B45309',
    text: '#B45309',
    bg: '#FFFBEB',
    border: '#FDE68A',
    strongBg: '#FEF3C7',
  },
  {
    name: 'Rose',
    dot: '#BE123C',
    text: '#BE123C',
    bg: '#FFF1F2',
    border: '#FECDD3',
    strongBg: '#FFE4E6',
  },
  {
    name: 'Violet',
    dot: '#6D28D9',
    text: '#6D28D9',
    bg: '#F5F3FF',
    border: '#DDD6FE',
    strongBg: '#EDE9FE',
  },
] as const;

export const MAX_COMPARED_SNAPSHOTS = 5;

export function getSnapshotColor(index: number): SnapshotColor {
  return SNAPSHOT_PALETTE[index % SNAPSHOT_PALETTE.length];
}
