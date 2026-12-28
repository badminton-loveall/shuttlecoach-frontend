import React, { useCallback, useRef, useState } from 'react';
import type { Drill, CourseSchedule } from '../types';
import { useDrills } from '../hooks/useDrills';
import { getDrillCategoryOptions } from '../constants/drillCatalogCategories';
import apiClient from '../utils/apiClient';
import { editSchedule, groupByDrillCategory } from '../utils/categorySchedule';
import './CurriculumDayGrid.css';

/**
 * CurriculumDayGrid
 *
 * Day-based curriculum editor: one row per drill category (Backhand,
 * Forehand, …) and one column per day. A cell can hold several stacked
 * drills, and a drill always sits in its own category's row.
 *
 * Left panel is a collapsible drill tree (grouped the same way DrillsTab's
 * category dropdown is computed, via getDrillCategoryOptions) with
 * multi-select checkboxes and inline rename (same PATCH /drills/:id DrillsTab
 * uses — a rename here shows up everywhere else immediately on refetch).
 * Right panel is the Category x Day grid.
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
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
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

  const categoryOf = (drillId: string) => drillById(drillId)?.category;

  const changeSchedule = (change: Parameters<typeof editSchedule>[2]) =>
    onScheduleChange(editSchedule(schedule, categoryOf, change));

  const addDay = () => {
    if (schedule.totalDays >= maxDays) return;
    onScheduleChange({ ...schedule, totalDays: schedule.totalDays + 1 });
  };

  // ─── Drag and drop (Pointer Events — see file header for why) ─────────────

  const findDropDay = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y);
    const cell = el?.closest('[data-drop-cell="true"]') as HTMLElement | null;
    return cell?.dataset.day ? Number(cell.dataset.day) : null;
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
        setHoveredDay(findDropDay(ev.clientX, ev.clientY));
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      isDraggingRef.current = false;
      setDragPayload(null);
      setDragPos(null);
      setHoveredDay(null);
    };

    const onUp = (ev: PointerEvent) => {
      const wasDragging = state.dragging;
      const day = wasDragging ? findDropDay(ev.clientX, ev.clientY) : null;
      cleanup();
      if (day === null) return;

      if (payload.kind === 'tree') {
        changeSchedule({ add: { day, drillIds: payload.drillIds } });
        setCheckedDrillIds(new Set());
      } else if (day !== payload.day) {
        changeSchedule({
          remove: { day: payload.day, drillId: payload.drillId },
          add: { day, drillIds: [payload.drillId] },
        });
      }
    };

    const onCancel = () => cleanup();

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  const dayNumbers = Array.from({ length: schedule.totalDays }, (_, i) => i + 1);
  const columnTemplate = `200px repeat(${schedule.totalDays}, 110px) 72px`;

  // Every category in the library gets a row, plus any the course already uses.
  const scheduled = groupByDrillCategory(schedule, categoryOf);
  const rowNames = Array.from(
    new Set([...allDrills.map((d) => d.category), ...scheduled.keys()])
  ).sort((a, b) => a.localeCompare(b));

  // While dragging, highlight the hovered day in the rows the drills will land in.
  const draggedIds = !dragPayload
    ? []
    : dragPayload.kind === 'tree'
      ? dragPayload.drillIds
      : [dragPayload.drillId];
  const draggedCategories = new Set(draggedIds.map(categoryOf));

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
                      onPointerDown={(e) =>
                        startDrag(
                          {
                            kind: 'tree',
                            drillIds: checkedDrillIds.has(drill.id)
                              ? Array.from(checkedDrillIds)
                              : [drill.id],
                          },
                          e
                        )
                      }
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

      {/* ─── Right: Category x Day grid ─── */}
      <div className="curriculum-day-grid__grid-wrapper">
        <div className="curriculum-day-grid__grid" style={{ gridTemplateColumns: columnTemplate }}>
          <div className="curriculum-day-grid__corner-cell">Category</div>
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

          {rowNames.map((category) => (
            <React.Fragment key={category}>
              <div className="curriculum-day-grid__row-label">{category}</div>

              {dayNumbers.map((day) => {
                const drillIds = scheduled.get(category)?.[day] ?? [];
                const isTarget = hoveredDay === day && draggedCategories.has(category);
                return (
                  <div
                    key={day}
                    data-drop-cell="true"
                    data-day={day}
                    className={`curriculum-day-grid__cell${
                      isTarget ? ' curriculum-day-grid__cell--hover' : ''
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
                          className="curriculum-day-grid__chip"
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
                  </div>
                );
              })}
              <div className="curriculum-day-grid__track-end-spacer" />
            </React.Fragment>
          ))}

          {rowNames.length === 0 && (
            <div
              className="curriculum-day-grid__empty"
              style={{ gridColumn: `1 / span ${schedule.totalDays + 2}` }}
            >
              No drills in your library yet — add drills to start building the curriculum.
            </div>
          )}
        </div>
      </div>

      {dragPayload && dragPos && (
        <div
          className="curriculum-day-grid__drag-ghost"
          style={{ left: dragPos.x, top: dragPos.y }}
        >
          {dragPayload.kind === 'tree'
            ? dragPayload.drillIds.length === 1
              ? drillById(dragPayload.drillIds[0])?.name ?? 'Drill'
              : `${dragPayload.drillIds.length} drills`
            : drillById(dragPayload.drillId)?.name ?? 'Drill'}
        </div>
      )}
    </div>
  );
};

export default CurriculumDayGrid;
