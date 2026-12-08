import type { RoomOption } from "../../services/adminService";
import {
  DAYS_OF_WEEK,
  TIME_SLOTS,
  getNextEndTime,
  type ScheduleSlot,
} from "../../utils/schedule";
import "./SessionScheduleBuilder.css";

interface SingleSlotPickerProps {
  slot: ScheduleSlot;
  rooms: RoomOption[];
  onChange: (nextSlot: ScheduleSlot) => void;
}

export function SingleSlotPicker({
  slot,
  rooms,
  onChange,
}: SingleSlotPickerProps) {
  const validEndSlots = TIME_SLOTS.filter((t) => t.value > slot.startTime);

  const handlePatch = (patch: Partial<ScheduleSlot>) => {
    const updated = { ...slot, ...patch };
    if (patch.startTime && updated.endTime <= patch.startTime) {
      updated.endTime = getNextEndTime(patch.startTime);
    }
    onChange(updated);
  };

  return (
    <div className="single-slot-grid">
      <div className="form-field">
        <label>Day</label>
        <select
          className="form-control"
          aria-label="Day"
          value={slot.day}
          onChange={(e) => handlePatch({ day: e.target.value })}
        >
          {DAYS_OF_WEEK.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label>Start Time</label>
        <select
          className="form-control"
          aria-label="Start time"
          value={slot.startTime}
          onChange={(e) => handlePatch({ startTime: e.target.value })}
        >
          {TIME_SLOTS.slice(0, -1).map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label>End Time</label>
        <select
          className="form-control"
          aria-label="End time"
          value={slot.endTime}
          onChange={(e) => handlePatch({ endTime: e.target.value })}
        >
          {validEndSlots.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label>Room</label>
        <select
          className="form-control"
          aria-label="Room"
          value={slot.room}
          onChange={(e) => handlePatch({ room: e.target.value })}
        >
          <option value="">Select room</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.name}>
              {r.name}
              {r.building ? ` — ${r.building}` : ""} ({r.capacity})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
