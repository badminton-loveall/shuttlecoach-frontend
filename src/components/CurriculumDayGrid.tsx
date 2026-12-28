import React, { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Drill, CourseSchedule } from '../types';
import { useDrills } from '../hooks/useDrills';
import { getDrillCategoryOptions } from '../constants/drillCatalogCategories';
import apiClient from '../utils/apiClient';
import { editSchedule, drillsByDay } from '../utils/daySchedule';
import './CurriculumDayGrid.css';

/**
 * CurriculumDayGrid
 *
 * Day-based curriculum editor: one column per day, each holding any mix of
 * drills from any category.
 *
 * Left panel is a collapsible drill tree (grouped the same way DrillsTab's
 * category dropdown is computed, via getDrillCategoryOptions) with
 * multi-select checkboxes and inline rename (same PATCH /drills/:id DrillsTab
 * uses — a rename here shows up everywhere else immediately on refetch).
 * Right panel is the row of day columns.
 *
 * Drag and drop is implemented with native Pointer Events rather than a DnD
 * library: @dnd-kit was the original plan, but the npm registry is blocked
 * on this environment's network (confirmed with two unrelated packages), so
 * this is the documented fallback. Pointer Events already unify mouse/touch/
 * pen, so this still works on phones (see touch-action: none in the CSS on
 * drag handles) without the extra dependency.
 *
 * Grid cells store drillId references (not embedded Drill snapshots), so a
 * drill rename or the "reuse a drill on another day" case both just work —
 * the tree never marks a drill "used up"; only dragging an *already placed*
 * chip to a different cell removes it from its original cell (a move), while
 * dragging from the tree always adds a fresh reference.
 */

type DragPayload =
  | { kind: 'tree'; drillIds: string[] }
  | { kind: 'cell'; day: number; drillId: string };

/** A day, and the drill the dragged ones will sit in front of (none: the end). */
interface DropTarget {
  day: number;
  before?: string;
}

interface CurriculumDayGridProps {
  schedule: CourseSchedule;
  onScheduleChange: (next: CourseSchedule) => void;
  disabled?: boolean;
  /** Drills already in the course that may belong to another center */
  courseDrills?: Record<string, Drill>;
  /** Upper bound on totalDays — kept in sync with the backend's own cap. */
  maxDays?: number;
}

const DEFAULT_MAX_DAYS = 180;
const DRAG_THRESHOLD_PX = 4;

export const CurriculumDayGrid: React.FC<CurriculumDayGridProps> = ({
  schedule,
  onScheduleChange,
  disabled = false,
  courseDrills,
  maxDays = DEFAULT_MAX_DAYS,
}) => {
  const { drills: allDrills, refetch: refetchDrills } = useDrills({ annotatePackStatus: true, scope: 'mine' });

  const [treeSearch, setTreeSearch] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
  const [checkedDrillIds, setCheckedDrillIds] = useState<Set<string>>(new Set());
  const [renamingDrillId, setRenamingDrillId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameSaving, setRenameSaving] = useState(false);

  // Drag visuals only — the actual drag/drop gesture state lives in local
  // closures created fresh per-gesture inside startDrag (see below), not in
  // React state, since it needs to be read/mutated synchronously from raw
  // window pointer listeners without waiting on a re-render.
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const isDraggingRef = useRef(false);

  const drillById = useCallback(
    (id: string): Drill | undefined => allDrills.find((d) => d.id === id) ?? courseDrills?.[id],
    [allDrills, courseDrills]
  );

  // ─── Drill tree grouping ───────────────────────────────────────────────────

  const categoryOptions = getDrillCategoryOptions(allDrills);
  const drillsByCategory = categoryOptions
    .map((category) => ({
      category,
      drills: allDrills.filter((d) => {
        if (d.category !== category) return false;
        if (!treeSearch) return true;
        return d.name.toLowerCase().includes(treeSearch.toLowerCase());
      }),
    }))
    .filter((g) => g.drills.length > 0);

  const toggleCategoryCollapsed = (category: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  const toggleChecked = (drillId: string) => {
    setCheckedDrillIds((prev) => {
      const next = new Set(prev);
      if (next.has(drillId)) next.delete(drillId);
      else next.add(drillId);
      return next;
    });
  };

  // ─── Inline rename (propagates everywhere via PATCH /drills/:id) ──────────

  const startRename = (drill: Drill) => {
    if (disabled || !drill.centerId) return; // global/catalog drills aren't editable here
    const activeCenterId = localStorage.getItem('active_center_id');
    if (activeCenterId && drill.centerId !== activeCenterId) return; // switch center to rename it
    setRenamingDrillId(drill.id);
    setRenameValue(drill.name);
  };

  const commitRename = async () => {
    const drillId = renamingDrillId;
    const value = renameValue.trim();
    setRenamingDrillId(null);
    if (!drillId) return;
    const original = drillById(drillId);
    if (!value || !original || value === original.name) return;
    setRenameSaving(true);
    try {
      await apiClient.patch(`/drills/${drillId}`, { name: value });
      await refetchDrills();
    } catch {
      // Best-effort: the drill keeps its previous name since we never
      // mutated local state optimistically.
    } finally {
      setRenameSaving(false);
    }
  };

  // ─── Schedule changes ──────────────────────────────────────────────────────

  const changeSchedule = (change: Parameters<typeof editSchedule>[1]) =>
    onScheduleChange(editSchedule(schedule, change));

  const addDay = () => {
    if (schedule.totalDays >= maxDays) return;
    onScheduleChange({ ...schedule, totalDays: schedule.totalDays + 1 });
  };

  // ─── Drag and drop (Pointer Events — see file header for why) ─────────────

  const findDropTarget = (x: number, y: number): DropTarget | null => {
    const el = document.elementFromPoint(x, y);
    const cell = el?.closest('[data-drop-cell="true"]') as HTMLElement | null;
    if (!cell?.dataset.day) return null;
    // Land in front of the first drill whose middle is below the pointer.
    const next = Array.from(cell.querySelectorAll<HTMLElement>('[data-drill-id]')).find((chip) => {
      const rect = chip.getBoundingClientRect();
      return y < rect.top + rect.height / 2;
    });
    return { day: Number(cell.dataset.day), before: next?.dataset.drillId };
  };

  const startDrag = (payload: DragPayload, e: React.PointerEvent) => {
    if (disabled || isDraggingRef.current) return;
    e.preventDefault();
    isDraggingRef.current = true;

    const state = { startX: e.clientX, startY: e.clientY, dragging: false };
    setDragPayload(payload);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - state.startX;
      const dy = ev.clientY - state.startY;
      if (!state.dragging && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
        state.dragging = true;
      }
      if (state.dragging) {
        setDragPos({ x: ev.clientX, y: ev.clientY });
        setDropTarget(findDropTarget(ev.clientX, ev.clientY));
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      isDraggingRef.current = false;
      setDragPayload(null);
      setDragPos(null);
      setDropTarget(null);
    };

    const onUp = (ev: PointerEvent) => {
      const wasDragging = state.dragging;
      const target = wasDragging ? findDropTarget(ev.clientX, ev.clientY) : null;
      cleanup();
      if (!target) return;
      const { day, before } = target;

      if (payload.kind === 'tree') {
        changeSchedule({ add: { day, before, drillIds: payload.drillIds } });
        setCheckedDrillIds(new Set());
      } else {
        changeSchedule({
          // Within the same day, adding already moves it.
          remove: day === payload.day ? undefined : { day: payload.day, drillId: payload.drillId },
          add: { day, before, drillIds: [payload.drillId] },
        });
      }
    };

    const onCancel = () => cleanup();

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  /** Grabbing a ticked drill drags every ticked one. */
  const startTreeDrag = (drillId: string, e: React.PointerEvent) =>
    startDrag(
      {
        kind: 'tree',
        drillIds: checkedDrillIds.has(drillId) ? Array.from(checkedDrillIds) : [drillId],
      },
      e
    );

  // ─── Render ─────────────────────────────────────────────────────────────────

  const dayNumbers = Array.from({ length: schedule.totalDays }, (_, i) => i + 1);
  const columnTemplate = `repeat(${schedule.totalDays}, 200px) 72px`;
  const scheduled = drillsByDay(schedule);
  const draggedIds = !dragPayload
    ? []
    : dragPayload.kind === 'tree'
      ? dragPayload.drillIds
      : [dragPayload.drillId];

  return (
    <div className={`curriculum-day-grid${disabled ? ' curriculum-day-grid--disabled' : ''}`}>
      {/* ─── Left: drill tree ─── */}
      <div className="curriculum-day-grid__tree">
        <div className="curriculum-day-grid__tree-header">
          <span className="text-label">Drill Library</span>
          <input
            type="text"
            value={treeSearch}
            onChange={(e) => setTreeSearch(e.target.value)}
            placeholder="Search drills…"
            className="input"
            style={{ padding: '6px 10px', fontSize: '12px' }}
          />
        </div>

        {checkedDrillIds.size > 0 && (
          <div className="curriculum-day-grid__selection-banner">
            <span>{checkedDrillIds.size} selected — drag any handle to place them all</span>
            <button type="button" onClick={() => setCheckedDrillIds(new Set())}>Clear</button>
          </div>
        )}

        <div className="curriculum-day-grid__tree-list">
          {drillsByCategory.length === 0 && (
            <p className="curriculum-step__drill-empty">No drills found</p>
          )}
          {drillsByCategory.map(({ category, drills }) => (
            <div key={category} className="curriculum-day-grid__tree-category">
              <div
                className="curriculum-day-grid__tree-category-header"
                onClick={() => toggleCategoryCollapsed(category)}
                role="button"
                tabIndex={0}
              >
                <span className="curriculum-day-grid__tree-caret">
                  {collapsedCategories.has(category) ? '▸' : '▾'}
                </span>
                <span>{category}</span>
                <span className="badge badge-secondary">{drills.length}</span>
              </div>

              {!collapsedCategories.has(category) &&
                drills.map((drill) => (
                  <div key={drill.id} className="curriculum-day-grid__tree-drill">
                    <span
                      className="curriculum-day-grid__drag-handle"
                      onPointerDown={(e) => startTreeDrag(drill.id, e)}
                      title="Drag to a day"
                      aria-label={`Drag ${drill.name} to a day`}
                    >
                      ⠿
                    </span>
                    <input
                      type="checkbox"
                      checked={checkedDrillIds.has(drill.id)}
                      onChange={() => toggleChecked(drill.id)}
                      disabled={disabled}
                    />
                    {renamingDrillId === drill.id ? (
                      <input
                        autoFocus
                        className="curriculum-day-grid__rename-input"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => void commitRename()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                          if (e.key === 'Escape') setRenamingDrillId(null);
                        }}
                      />
                    ) : (
                      <span
                        className="curriculum-day-grid__drill-name"
                        // Mouse only: on touch, swiping a name must still scroll the list.
                        onPointerDown={(e) => {
                          if (e.pointerType === 'mouse' && e.button === 0) startTreeDrag(drill.id, e);
                        }}
                        onClick={() => startRename(drill)}
                        title={
                          drill.centerId
                            ? 'Click to rename (updates everywhere)'
                            : 'Catalog drill — not editable here'
                        }
                      >
                        {drill.name}
                        {renameSaving && renamingDrillId === drill.id ? '…' : ''}
                      </span>
                    )}
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>

      {/* ─── Right: day columns ─── */}
      <div className="curriculum-day-grid__grid-wrapper">
        <div className="curriculum-day-grid__grid" style={{ gridTemplateColumns: columnTemplate }}>
          {dayNumbers.map((day) => (
            <div key={day} className="curriculum-day-grid__day-header">
              Day {day}
            </div>
          ))}
          <button
            type="button"
            className="curriculum-day-grid__add-day"
            onClick={addDay}
            disabled={disabled || schedule.totalDays >= maxDays}
            title="Add a day column"
          >
            + Day
          </button>

          {dayNumbers.map((day) => {
                const drillIds = scheduled[day] ?? [];
                return (
                  <div
                    key={day}
                    data-drop-cell="true"
                    data-day={day}
                    className={`curriculum-day-grid__cell${
                      dropTarget?.day === day ? ' curriculum-day-grid__cell--hover' : ''
                    }`}
                  >
                    {drillIds.length === 0 && (
                      <span className="curriculum-day-grid__cell-placeholder">+</span>
                    )}
                    {drillIds.map((drillId) => {
                      const d = drillById(drillId);
                      return (
                        <div
                          key={drillId}
                          data-drill-id={drillId}
                          className={`curriculum-day-grid__chip${
                            dropTarget?.day === day && dropTarget.before === drillId
                              ? ' curriculum-day-grid__chip--drop-before'
                              : ''
                          }`}
                          title={d?.name}
                          onPointerDown={(e) => startDrag({ kind: 'cell', day, drillId }, e)}
                        >
                          <span className="curriculum-day-grid__chip-name">
                            {d ? d.name : '(deleted drill)'}
                          </span>
                          {!disabled && (
                            <button
                              type="button"
                              className="curriculum-day-grid__chip-remove"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={() => changeSchedule({ remove: { day, drillId } })}
                              aria-label={`Remove ${d ? d.name : 'drill'} from Day ${day}`}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {dropTarget?.day === day && !dropTarget.before && drillIds.length > 0 && (
                      <div className="curriculum-day-grid__drop-end" />
                    )}
                  </div>
                );
              })}
        </div>
      </div>

      {/* Portalled to <body> so no transformed ancestor can offset it from the pointer. */}
      {dragPayload &&
        dragPos &&
        createPortal(
          <div
            className={`curriculum-day-grid__drag-ghost${
              draggedIds.length > 1 ? ' curriculum-day-grid__drag-ghost--stack' : ''
            }`}
            style={{ left: dragPos.x, top: dragPos.y }}
          >
            {draggedIds.length > 1
              ? `${draggedIds.length} drills`
              : drillById(draggedIds[0])?.name ?? 'Drill'}
          </div>,
          document.body
        )}
    </div>
  );
};

export default CurriculumDayGrid;
