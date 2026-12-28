import React, { useCallback, useRef, useState } from 'react';
import type { Drill, CourseSchedule } from '../types';
import { useDrills } from '../hooks/useDrills';
import { getDrillCategoryOptions } from '../constants/drillCatalogCategories';
import apiClient from '../utils/apiClient';
import './CurriculumDayGrid.css';

/**
 * CurriculumDayGrid
 *
 * Day-based curriculum editor: Category -> Track -> Day grid, replacing the
 * old week-based CurriculumWeekEditor for anything built with the new
 * curriculum model (Level -> Course -> Category -> Track -> Day). A cell is
 * one (track, day) pair and can hold several stacked drills.
 *
 * Left panel is a collapsible drill tree (grouped the same way DrillsTab's
 * category dropdown is computed, via getDrillCategoryOptions) with
 * multi-select checkboxes and inline rename (same PATCH /drills/:id DrillsTab
 * uses — a rename here shows up everywhere else immediately on refetch).
 * Right panel is the Category/Track x Day grid.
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

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

type DragPayload =
  | { kind: 'tree'; drillIds: string[] }
  | { kind: 'cell'; trackId: string; day: number; drillId: string };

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
  const [hoveredCellKey, setHoveredCellKey] = useState<string | null>(null);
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

  // ─── Schedule mutation helpers (all immutable) ─────────────────────────────

  const updateSchedule = (mutator: (s: CourseSchedule) => CourseSchedule) => {
    onScheduleChange(mutator(schedule));
  };

  const addCategory = () => {
    updateSchedule((s) => ({
      ...s,
      categories: [...s.categories, { id: makeId(), name: '', tracks: [{ id: makeId(), days: {} }] }],
    }));
  };

  const removeCategory = (categoryId: string) => {
    if (!window.confirm('Remove this category and all its tracks?')) return;
    updateSchedule((s) => ({ ...s, categories: s.categories.filter((c) => c.id !== categoryId) }));
  };

  const renameCategory = (categoryId: string, name: string) => {
    updateSchedule((s) => ({
      ...s,
      categories: s.categories.map((c) => (c.id === categoryId ? { ...c, name } : c)),
    }));
  };

  const addTrack = (categoryId: string) => {
    updateSchedule((s) => ({
      ...s,
      categories: s.categories.map((c) =>
        c.id === categoryId ? { ...c, tracks: [...c.tracks, { id: makeId(), days: {} }] } : c
      ),
    }));
  };

  const removeTrack = (categoryId: string, trackId: string) => {
    if (!window.confirm('Remove this track and its assigned drills?')) return;
    updateSchedule((s) => ({
      ...s,
      categories: s.categories.map((c) =>
        c.id === categoryId ? { ...c, tracks: c.tracks.filter((t) => t.id !== trackId) } : c
      ),
    }));
  };

  const addDay = () => {
    if (schedule.totalDays >= maxDays) return;
    updateSchedule((s) => ({ ...s, totalDays: s.totalDays + 1 }));
  };

  const addDrillsToCell = (trackId: string, day: number, drillIds: string[]) => {
    updateSchedule((s) => ({
      ...s,
      categories: s.categories.map((c) => ({
        ...c,
        tracks: c.tracks.map((t) => {
          if (t.id !== trackId) return t;
          const existing = t.days[day] ?? [];
          const toAdd = drillIds.filter((id) => !existing.includes(id));
          if (toAdd.length === 0) return t;
          return { ...t, days: { ...t.days, [day]: [...existing, ...toAdd] } };
        }),
      })),
    }));
  };

  const moveDrillBetweenCells = (
    fromTrackId: string,
    fromDay: number,
    toTrackId: string,
    toDay: number,
    drillId: string
  ) => {
    if (fromTrackId === toTrackId && fromDay === toDay) return;
    updateSchedule((s) => ({
      ...s,
      categories: s.categories.map((c) => ({
        ...c,
        tracks: c.tracks.map((t) => {
          let next = t;
          if (next.id === fromTrackId) {
            const existing = next.days[fromDay] ?? [];
            const nextDays = { ...next.days };
            const filtered = existing.filter((id) => id !== drillId);
            if (filtered.length === 0) delete nextDays[fromDay];
            else nextDays[fromDay] = filtered;
            next = { ...next, days: nextDays };
          }
          if (next.id === toTrackId) {
            const existing = next.days[toDay] ?? [];
            if (!existing.includes(drillId)) {
              next = { ...next, days: { ...next.days, [toDay]: [...existing, drillId] } };
            }
          }
          return next;
        }),
      })),
    }));
  };

  const removeDrillFromCell = (trackId: string, day: number, drillId: string) => {
    updateSchedule((s) => ({
      ...s,
      categories: s.categories.map((c) => ({
        ...c,
        tracks: c.tracks.map((t) => {
          if (t.id !== trackId) return t;
          const existing = t.days[day] ?? [];
          const filtered = existing.filter((id) => id !== drillId);
          const nextDays = { ...t.days };
          if (filtered.length === 0) delete nextDays[day];
          else nextDays[day] = filtered;
          return { ...t, days: nextDays };
        }),
      })),
    }));
  };

  // ─── Drag and drop (Pointer Events — see file header for why) ─────────────

  const findDropCell = (x: number, y: number): { trackId: string; day: number } | null => {
    const el = document.elementFromPoint(x, y);
    const cell = el?.closest('[data-drop-cell="true"]') as HTMLElement | null;
    if (!cell) return null;
    const trackId = cell.dataset.trackId;
    const day = cell.dataset.day ? Number(cell.dataset.day) : NaN;
    if (!trackId || Number.isNaN(day)) return null;
    return { trackId, day };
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
        const cell = findDropCell(ev.clientX, ev.clientY);
        setHoveredCellKey(cell ? `${cell.trackId}:${cell.day}` : null);
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      isDraggingRef.current = false;
      setDragPayload(null);
      setDragPos(null);
      setHoveredCellKey(null);
    };

    const onUp = (ev: PointerEvent) => {
      const wasDragging = state.dragging;
      const cell = wasDragging ? findDropCell(ev.clientX, ev.clientY) : null;
      cleanup();
      if (!wasDragging || !cell) return;

      if (payload.kind === 'tree') {
        addDrillsToCell(cell.trackId, cell.day, payload.drillIds);
        setCheckedDrillIds(new Set());
      } else {
        moveDrillBetweenCells(payload.trackId, payload.day, cell.trackId, cell.day, payload.drillId);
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

      {/* ─── Right: Category/Track x Day grid ─── */}
      <div className="curriculum-day-grid__grid-wrapper">
        <div className="curriculum-day-grid__grid" style={{ gridTemplateColumns: columnTemplate }}>
          <div className="curriculum-day-grid__corner-cell">Category / Track</div>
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

          {schedule.categories.map((category) => (
            <React.Fragment key={category.id}>
              <div
                className="curriculum-day-grid__category-row"
                style={{ gridColumn: `1 / span ${schedule.totalDays + 2}` }}
              >
                <input
                  className="input curriculum-day-grid__category-name"
                  value={category.name}
                  onChange={(e) => renameCategory(category.id, e.target.value)}
                  placeholder="Category name, e.g. Grip"
                  disabled={disabled}
                />
                <button
                  type="button"
                  className="curriculum-day-grid__small-btn"
                  onClick={() => addTrack(category.id)}
                  disabled={disabled}
                >
                  + Track
                </button>
                <button
                  type="button"
                  className="curriculum-day-grid__small-btn curriculum-day-grid__small-btn--danger"
                  onClick={() => removeCategory(category.id)}
                  disabled={disabled}
                  aria-label={`Remove category ${category.name || 'Untitled'}`}
                >
                  ✕
                </button>
              </div>

              {category.tracks.map((track, trackIndex) => (
                <React.Fragment key={track.id}>
                  <div className="curriculum-day-grid__track-label">
                    <span>Track {trackIndex + 1}</span>
                    <button
                      type="button"
                      className="curriculum-day-grid__small-btn curriculum-day-grid__small-btn--danger"
                      onClick={() => removeTrack(category.id, track.id)}
                      disabled={disabled}
                      aria-label={`Remove track ${trackIndex + 1}`}
                    >
                      ✕
                    </button>
                  </div>

                  {dayNumbers.map((day) => {
                    const cellKey = `${track.id}:${day}`;
                    const drillIds = track.days[day] ?? [];
                    return (
                      <div
                        key={day}
                        data-drop-cell="true"
                        data-track-id={track.id}
                        data-day={day}
                        className={`curriculum-day-grid__cell${
                          hoveredCellKey === cellKey ? ' curriculum-day-grid__cell--hover' : ''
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
                              onPointerDown={(e) =>
                                startDrag({ kind: 'cell', trackId: track.id, day, drillId }, e)
                              }
                            >
                              <span className="curriculum-day-grid__chip-name">
                                {d ? d.name : '(deleted drill)'}
                              </span>
                              {!disabled && (
                                <button
                                  type="button"
                                  className="curriculum-day-grid__chip-remove"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={() => removeDrillFromCell(track.id, day, drillId)}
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
            </React.Fragment>
          ))}

          {schedule.categories.length === 0 && (
            <div
              className="curriculum-day-grid__empty"
              style={{ gridColumn: `1 / span ${schedule.totalDays + 2}` }}
            >
              No categories yet — add one to start building the grid.
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn btn-secondary curriculum-day-grid__add-category"
          onClick={addCategory}
          disabled={disabled}
        >
          + Category
        </button>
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
