import React from 'react';
import { getSnapshotColor } from '../data/palette';

export interface SnapshotInlineItem {
  snapshotId: string;
  snapshotName: string;
  value: string;
}

interface InlineValuesProps {
  items: SnapshotInlineItem[];
  className?: string;
}

/**
 * Renders a single bold value when 1 snapshot is loaded, or a slash-separated
 * series of color-coded chips `[Blue $X] / [Green $Y]` when 2-5 snapshots are loaded.
 */
export const InlineValues: React.FC<InlineValuesProps> = ({ items, className }) => {
  if (items.length === 0) return null;
  if (items.length === 1) {
    return (
      <strong className={className} title={items[0].snapshotName}>
        {items[0].value}
      </strong>
    );
  }

  return (
    <span className={`inline-vals ${className ?? ''}`}>
      {items.map((item, idx) => {
        const col = getSnapshotColor(idx);
        return (
          <React.Fragment key={item.snapshotId}>
            {idx > 0 && <span className="inline-sep" aria-hidden="true">/</span>}
            <span
              className="val-chip"
              title={`${item.snapshotName}: ${item.value}`}
              style={{
                color: col.text,
                backgroundColor: col.bg,
                borderColor: col.border,
              }}
            >
              {item.value}
            </span>
          </React.Fragment>
        );
      })}
    </span>
  );
};

interface SnapshotTagProps {
  index: number;
  name: string;
}

export const SnapshotTag: React.FC<SnapshotTagProps> = ({ index, name }) => {
  const col = getSnapshotColor(index);
  return (
    <span
      className="snap-tag"
      style={{
        color: col.text,
        backgroundColor: col.bg,
        borderColor: col.border,
      }}
    >
      <span className="snap-dot" style={{ backgroundColor: col.dot }} aria-hidden="true" />
      <span>{name}</span>
    </span>
  );
};
