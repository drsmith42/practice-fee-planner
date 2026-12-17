import { useRef, useState } from 'react';
import type React from 'react';
import { computeDropIndex, reorderList, type DropPosition } from './reorder';

export interface DragState {
  scope: string;
  index: number;
}

export interface DropTargetState {
  scope: string;
  index: number;
  position: DropPosition;
}

export function useRowReorder() {
  const dragRef = useRef<DragState | null>(null);
  const [dragging, setDragging] = useState<DragState | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTargetState | null>(null);

  const clearDrag = () => {
    dragRef.current = null;
    setDragging(null);
    setDropTarget(null);
  };

  const getRowClassName = (scope: string, index: number): string => {
    const classes: string[] = [];
    if (dragging?.scope === scope && dragging.index === index) {
      classes.push('row-dragging');
    }
    if (dropTarget?.scope === scope && dropTarget.index === index) {
      classes.push(
        dropTarget.position === 'before' ? 'row-drop-before' : 'row-drop-after'
      );
    }
    return classes.join(' ');
  };

  const getRowDropProps = <T,>(
    scope: string,
    targetIndex: number,
    items: readonly T[],
    applyReorder: (nextItems: T[]) => void
  ) => ({
    onDragOver: (e: React.DragEvent<HTMLTableRowElement>) => {
      const active = dragRef.current;
      if (!active || active.scope !== scope) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const rect = e.currentTarget.getBoundingClientRect();
      const position: DropPosition =
        e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      setDropTarget((prev) =>
        prev?.scope === scope && prev.index === targetIndex && prev.position === position
          ? prev
          : { scope, index: targetIndex, position }
      );
    },
    onDragLeave: (e: React.DragEvent<HTMLTableRowElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setDropTarget((prev) =>
          prev?.scope === scope && prev.index === targetIndex ? null : prev
        );
      }
    },
    onDrop: (e: React.DragEvent<HTMLTableRowElement>) => {
      const active = dragRef.current;
      if (!active || active.scope !== scope) return;
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const position: DropPosition =
        e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      const destIndex = computeDropIndex(active.index, targetIndex, position);
      if (destIndex !== active.index) {
        applyReorder(reorderList(items, active.index, destIndex));
      }
      clearDrag();
    },
  });

  const getHandleProps = <T,>(
    scope: string,
    index: number,
    items: readonly T[],
    applyReorder: (nextItems: T[]) => void,
    itemLabel?: string
  ) => ({
    draggable: true,
    role: 'button' as const,
    tabIndex: 0,
    className: 'drag-handle',
    'aria-label': `Reorder ${itemLabel || 'row'}: drag or press up and down arrow keys`,
    title: 'Drag to reorder (or use ↑ / ↓ arrow keys)',
    onDragStart: (e: React.DragEvent<HTMLElement>) => {
      const next: DragState = { scope, index };
      dragRef.current = next;
      setDragging(next);
      setDropTarget(null);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(index));
      const tr = e.currentTarget.closest('tr');
      if (tr && typeof e.dataTransfer.setDragImage === 'function') {
        e.dataTransfer.setDragImage(tr, 24, 18);
      }
    },
    onDragEnd: clearDrag,
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'ArrowUp' && index > 0) {
        e.preventDefault();
        applyReorder(reorderList(items, index, index - 1));
      } else if (e.key === 'ArrowDown' && index < items.length - 1) {
        e.preventDefault();
        applyReorder(reorderList(items, index, index + 1));
      }
    },
  });

  return {
    getRowClassName,
    getRowDropProps,
    getHandleProps,
  };
}
