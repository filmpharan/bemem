"use client";

import { useCallback, useRef, useState } from "react";

const DRAG_THRESHOLD_PX = 6;

/**
 * Adds desktop mouse click-and-drag horizontal scrolling to an overflow-x-auto container
 * while leaving native mobile touch scrolling completely untouched.
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const isDownRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const didDragRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const onMouseDown = useCallback((e: React.MouseEvent<T>) => {
    if (e.button !== 0) return; // Left mouse button only
    const el = ref.current;
    if (!el) return;

    isDownRef.current = true;
    didDragRef.current = false;
    startXRef.current = e.pageX - el.offsetLeft;
    startScrollLeftRef.current = el.scrollLeft;
  }, []);

  const onMouseMove = useCallback((e: React.MouseEvent<T>) => {
    if (!isDownRef.current) return;
    const el = ref.current;
    if (!el) return;

    const x = e.pageX - el.offsetLeft;
    const dx = x - startXRef.current;

    if (!didDragRef.current && Math.abs(dx) > DRAG_THRESHOLD_PX) {
      didDragRef.current = true;
      setIsDragging(true);
    }

    if (didDragRef.current) {
      e.preventDefault();
      el.scrollLeft = startScrollLeftRef.current - dx;
    }
  }, []);

  const endDrag = useCallback(() => {
    if (!isDownRef.current) return;
    isDownRef.current = false;
    setIsDragging(false);
  }, []);

  const onClickCapture = useCallback((e: React.MouseEvent<T>) => {
    if (didDragRef.current) {
      e.preventDefault();
      e.stopPropagation();
      didDragRef.current = false;
    }
  }, []);

  const onDragStart = useCallback((e: React.DragEvent<T>) => {
    e.preventDefault();
  }, []);

  return {
    ref,
    isDragging,
    dragClassName: isDragging
      ? "cursor-grabbing select-none"
      : "cursor-grab select-none",
    handlers: {
      onMouseDown,
      onMouseMove,
      onMouseUp: endDrag,
      onMouseLeave: endDrag,
      onClickCapture,
      onDragStart,
    },
  };
}
