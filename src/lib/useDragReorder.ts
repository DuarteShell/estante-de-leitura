import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface DropTarget {
  id: string;
  /** soltar depois (à direita) do alvo */
  after: boolean;
}

/**
 * Arrastar para reordenar com pointer events (mouse e toque).
 * Os itens precisam ter `data-drag-id`. Um "fantasma" (cópia do item) segue o dedo
 * e a página rola sozinha perto das bordas da tela.
 */
export function useDragReorder(enabled: boolean, onDrop: (dragId: string, target: DropTarget) => void, horizontalHandle?: string) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<DropTarget | null>(null);
  const st = useRef<{
    id: string;
    ghost: HTMLElement;
    dx: number;
    dy: number;
    x: number;
    y: number;
    target: DropTarget | null;
    raf: number;
    detach: () => void;
  } | null>(null);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;

  const findTarget = (x: number, y: number): DropTarget | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drag-id]');
    if (!el || !st.current) return null;
    const id = el.dataset.dragId!;
    if (id === st.current.id) return null;
    const r = el.getBoundingClientRect();
    return { id, after: x > r.left + r.width / 2 };
  };

  const cleanup = useCallback(() => {
    const s = st.current;
    if (!s) return;
    cancelAnimationFrame(s.raf);
    s.detach();
    s.ghost.remove();
    st.current = null;
    document.body.classList.remove('dragging');
    setDragId(null);
    setOver(null);
  }, []);

  useEffect(() => cleanup, [cleanup]);
  useEffect(() => {
    if (!enabled) cleanup();
  }, [enabled, cleanup]);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || st.current || !e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const id = el.dataset.dragId;
    if (!id) return;
    const row = horizontalHandle ? el.parentElement : null;
    if (horizontalHandle && !(e.target as Element).closest(horizontalHandle)) return;
    if (!row) e.preventDefault();
    const { pointerId, clientX, clientY } = e;
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-drag-id');
    ghost.classList.add('drag-ghost');
    Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '1000', pointerEvents: 'none' });
    ghost.setAttribute('inert', '');
    const start = () => {
      document.body.appendChild(ghost);
      document.body.classList.add('dragging');
      setDragId(id);
    };

    const locate = (x: number, y: number): DropTarget | null => {
      if (!row) return findTarget(x, y);
      const bounds = row.getBoundingClientRect();
      if (y < bounds.top || y > bounds.bottom) return null;
      const items = Array.from(row.querySelectorAll<HTMLElement>('[data-drag-id]'));
      const first = items[0]?.getBoundingClientRect();
      if (!first || items.length < 2) return null;
      const step = items[1].getBoundingClientRect().left - first.left;
      const slot = Math.round((x - first.left - first.width / 2) / step);
      const target = items[Math.max(0, Math.min(items.length - 1, slot))];
      return target === el ? null : { id: target.dataset.dragId!, after: target.offsetLeft > el.offsetLeft };
    };

    const move = (ev: PointerEvent) => {
      const s = st.current;
      if (!s || ev.pointerId !== pointerId) return;
      if (!ghost.isConnected) {
        if (Math.abs(ev.clientX - clientX) < 6) return;
        start();
      }
      s.x = ev.clientX;
      s.y = ev.clientY;
      s.ghost.style.left = `${ev.clientX - s.dx}px`;
      s.ghost.style.top = `${ev.clientY - s.dy}px`;
      const t = locate(ev.clientX, ev.clientY);
      if (t?.id !== s.target?.id || t?.after !== s.target?.after) {
        s.target = t;
        setOver(t);
      }
    };
    // Rola a fila pelas laterais ou a página pelo topo e rodapé.
    const scroll = () => {
      const s = st.current;
      if (!s) return;
      const edge = 70;
      const bounds = row?.getBoundingClientRect();
      const speed = bounds
        ? Math.min(0, Math.max(-12, (s.x - bounds.left - 36) / 4)) + Math.max(0, Math.min(12, (s.x - bounds.right + 36) / 4))
        : s.y < edge ? -(edge - s.y) / 4 : s.y > window.innerHeight - edge ? (s.y - (window.innerHeight - edge)) / 4 : 0;
      if (speed && ghost.isConnected) {
        if (row) row.scrollLeft += speed;
        else window.scrollBy(0, speed);
        const t = locate(s.x, s.y);
        if (t?.id !== s.target?.id || t?.after !== s.target?.after) {
          s.target = t;
          setOver(t);
        }
      }
      s.raf = requestAnimationFrame(scroll);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const target = ev.type === 'pointerup' ? st.current?.target : null;
      if (row && ghost.isConnected && ev.type === 'pointerup') {
        // O clique sintetizado ao soltar não deve abrir a ficha do livro.
        const cancelClick = (event: MouseEvent) => {
          event.preventDefault();
          event.stopPropagation();
        };
        window.addEventListener('click', cancelClick, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', cancelClick, true), 0);
      }
      cleanup();
      if (target) dropRef.current(id, target);
    };
    const detach = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('blur', cleanup);
    };
    st.current = { id, ghost, dx: clientX - r.left, dy: clientY - r.top, x: clientX, y: clientY, target: null, raf: requestAnimationFrame(scroll), detach };
    if (!row) start();
    window.addEventListener('blur', cleanup);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return {
    dragId,
    over,
    /** props para cada item arrastável */
    itemProps: (id: string) => ({
      'data-drag-id': id,
      onPointerDown,
      // no modo de organizar, tocar não abre o livro
      onClick: enabled && !horizontalHandle ? (e: { preventDefault: () => void }) => e.preventDefault() : undefined,
      onDragStart: (e: { preventDefault: () => void }) => e.preventDefault()
    })
  };
}

/** Move `dragId` para antes/depois de `target.id` dentro de `ids`. */
export function moveId(ids: string[], dragId: string, target: DropTarget): string[] {
  const rest = ids.filter((x) => x !== dragId);
  const i = rest.indexOf(target.id);
  if (i < 0) return ids;
  rest.splice(target.after ? i + 1 : i, 0, dragId);
  return rest;
}

/**
 * Move um bloco de ids (ex.: uma saga inteira) para antes/depois do bloco do alvo.
 * `blockOf` devolve o bloco a que um id pertence (ele mesmo, se for livro único).
 */
export function moveBlock(ids: string[], dragId: string, target: DropTarget, blockOf: (id: string) => string[]): string[] {
  const block = new Set(blockOf(dragId));
  if (block.has(target.id)) return ids;
  const targetBlock = blockOf(target.id);
  const anchor = target.after ? targetBlock[targetBlock.length - 1] : targetBlock[0];
  const rest = ids.filter((x) => !block.has(x));
  const i = rest.indexOf(anchor);
  if (i < 0) return ids;
  const moving = ids.filter((x) => block.has(x));
  rest.splice(target.after ? i + 1 : i, 0, ...moving);
  return rest;
}
