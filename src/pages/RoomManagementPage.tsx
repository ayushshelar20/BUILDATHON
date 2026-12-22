import { useState } from 'react';
import {
  DoorOpen,
  Plus,
  Pencil,
  Trash2,
  Monitor,
  ShieldCheck,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { api } from '../api/client';
import type { Room, TimeWindow } from '../types';
import { formatRoomLabel, formatTimeRange } from '../utils/format';
import { Modal } from '../components/Modal';

interface RoomManagementPageProps {
  rooms: Room[];
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

const EQUIPMENT_PRESETS = ['Projector', 'Whiteboard', 'Computers', 'DBMS Software', 'Networking Kits', 'AC'];

export function RoomManagementPage({
  rooms,
  searchQuery,
  onRefresh,
  onToast,
}: RoomManagementPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<Room['type']>('classroom');
  const [building, setBuilding] = useState('Academic Block A');
  const [capacity, setCapacity] = useState('60');
  const [equipment, setEquipment] = useState<string[]>([]);
  const [computersTotal, setComputersTotal] = useState('0');
  const [computersWorking, setComputersWorking] = useState('0');
  const [equipmentVerified, setEquipmentVerified] = useState(false);
  const [status, setStatus] = useState<Room['status']>('available');
  const [notes, setNotes] = useState('');
  const [freeWindows, setFreeWindows] = useState<TimeWindow[]>([]);
  const [freeStart, setFreeStart] = useState('12:00');
  const [freeEnd, setFreeEnd] = useState('13:00');
  const [saving, setSaving] = useState(false);

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? rooms.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q) ||
          r.equipment.some((eq) => eq.toLowerCase().includes(q))
      )
    : rooms;

  const openCreate = () => {
    setEditing(null);
    setName('');
    setType('classroom');
    setBuilding('Academic Block A');
    setCapacity('60');
    setEquipment(['Projector', 'Whiteboard']);
    setComputersTotal('0');
    setComputersWorking('0');
    setEquipmentVerified(true);
    setStatus('available');
    setNotes('');
    setFreeWindows([]);
    setModalOpen(true);
  };

  const openEdit = (r: Room) => {
    setEditing(r);
    setName(r.name);
    setType(r.type);
    setBuilding(r.building);
    setCapacity(String(r.capacity));
    setEquipment([...r.equipment]);
    setComputersTotal(String(r.computersTotal));
    setComputersWorking(String(r.computersWorking));
    setEquipmentVerified(r.equipmentVerified);
    setStatus(r.status);
    setNotes(r.notes);
    setFreeWindows([...r.freeWindows]);
    setModalOpen(true);
  };

  const toggleEq = (item: string) => {
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleSave = async () => {
    if (!name.trim()) {
      onToast('error', 'Room name is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        type,
        building: building.trim(),
        capacity: Math.max(0, Number(capacity) || 0),
        equipment,
        computersTotal: Math.max(0, Number(computersTotal) || 0),
        computersWorking: Math.max(0, Number(computersWorking) || 0),
        equipmentVerified,
        status,
        notes: notes.trim(),
        freeWindows,
      };
      if (editing) {
        await api.updateRoom(editing.id, payload);
        onToast('success', 'Room Updated', `${formatRoomLabel(name, type)} saved.`);
      } else {
        await api.createRoom(payload);
        onToast('success', 'Room Added', `${formatRoomLabel(name, type)} added.`);
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      onToast('error', 'Save failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: Room) => {
    try {
      await api.deleteRoom(r.id);
      await onRefresh();
      onToast('success', 'Room removed', `${r.name} was deleted.`);
    } catch (err) {
      onToast('error', 'Cannot delete room', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Room Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage classrooms and laboratories, verify working computers & software, and control free periods.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#272767] hover:bg-[#1E1E54] text-white px-4 py-2 text-sm font-medium self-start cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Room / Lab
        </button>
      </div>

      {/* Rooms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((r) => (
          <div key={r.id} className="cr-card cr-card-hover p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                    r.type === 'lab' ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {r.type === 'lab' ? <Monitor className="h-5 w-5" /> : <DoorOpen className="h-5 w-5" />}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {formatRoomLabel(r.name, r.type)}
                    </h3>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {r.type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{r.building}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(r)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label={`Edit ${r.name}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(r)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label={`Delete ${r.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize border ${
                  r.status === 'available'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : r.status === 'maintenance'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {r.status}
              </span>
              {r.type === 'lab' && (
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {r.computersTotal > 0
                    ? `${r.computersWorking}/${r.computersTotal} PCs working`
                    : 'PC count not configured'}
                </span>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="text-slate-400 font-medium mb-1">Equipment Verification</div>
                {r.equipmentVerified && r.equipment.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {r.equipment.map((eq) => (
                      <span
                        key={eq}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-700 font-medium"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {eq}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-800 font-medium">
                    <AlertTriangle className="h-3 w-3" />
                    Pending verification
                  </span>
                )}
              </div>

              <div>
                <div className="text-slate-400 font-medium mb-1 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Free Windows
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.freeWindows.map((w, i) => (
                    <span
                      key={i}
                      className="rounded-md bg-slate-100 border border-slate-200/80 px-2 py-0.5 text-slate-700 font-medium tabular-nums"
                    >
                      {formatTimeRange(w.start, w.end)}
                    </span>
                  ))}
                </div>
              </div>

              {r.unavailableWindows.length > 0 && (
                <div>
                  <div className="text-rose-500 font-medium mb-1">Outage Windows</div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.unavailableWindows.map((w, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-rose-700 font-medium tabular-nums"
                      >
                        {formatTimeRange(w.start, w.end)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {r.notes && (
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                  {r.notes}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${formatRoomLabel(editing.name, editing.type)}` : 'Add Room or Lab'}
        subtitle="Classrooms are strictly excluded from hosting practical/lab sessions."
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-[#272767] hover:bg-[#1E1E54] disabled:opacity-60 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Resource'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Room / Lab Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="e.g. Lab 3 or 304"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Room Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Room['type'])}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm bg-white"
              >
                <option value="classroom">Classroom</option>
                <option value="lab">Laboratory</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Building</label>
              <input
                type="text"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Room['status'])}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm bg-white"
              >
                <option value="available">Available</option>
                <option value="maintenance">Maintenance</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>
          </div>

          {type === 'lab' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Total PCs</label>
                <input
                  type="number"
                  min={0}
                  value={computersTotal}
                  onChange={(e) => setComputersTotal(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Working PCs</label>
                <input
                  type="number"
                  min={0}
                  value={computersWorking}
                  onChange={(e) => setComputersWorking(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Equipment</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_PRESETS.map((eq) => {
                const selected = equipment.includes(eq);
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => toggleEq(eq)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      selected
                        ? 'bg-teal-50 border-teal-500 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '}
                    {eq}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 mt-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={equipmentVerified}
                onChange={(e) => setEquipmentVerified(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Mark equipment & software as verified operational</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Free Windows</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {freeWindows.map((w, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs tabular-nums"
                >
                  {formatTimeRange(w.start, w.end)}
                  <button
                    type="button"
                    onClick={() => setFreeWindows((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={freeStart}
                onChange={(e) => setFreeStart(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs tabular-nums"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="time"
                value={freeEnd}
                onChange={(e) => setFreeEnd(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  if (freeStart < freeEnd) {
                    setFreeWindows((prev) => [...prev, { start: freeStart, end: freeEnd }]);
                  }
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-medium cursor-pointer"
              >
                + Add Slot
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs resize-none"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
