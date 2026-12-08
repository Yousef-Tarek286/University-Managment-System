export const DAYS_OF_WEEK = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"] as const;

export const TIME_SLOTS = [
  { value: "08:30", label: "8:30 AM" },
  { value: "09:30", label: "9:30 AM" },
  { value: "10:30", label: "10:30 AM" },
  { value: "11:30", label: "11:30 AM" },
  { value: "12:30", label: "12:30 PM" },
  { value: "13:30", label: "1:30 PM" },
  { value: "14:30", label: "2:30 PM" },
  { value: "15:30", label: "3:30 PM" },
  { value: "16:30", label: "4:30 PM" },
  { value: "17:30", label: "5:30 PM" },
  { value: "18:30", label: "6:30 PM" },
  { value: "19:30", label: "7:30 PM" },
  { value: "20:30", label: "8:30 PM" },
] as const;

export interface ScheduleSlot {
  day: string;
  startTime: string;
  endTime: string;
  room: string;
}

export function formatTimeSlotLabel(hhmm: string): string {
  const found = TIME_SLOTS.find((t) => t.value === hhmm);
  if (found) return found.label;
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr || "00"} ${suffix}`;
}

export function getNextEndTime(startTime: string): string {
  const idx = TIME_SLOTS.findIndex((t) => t.value === startTime);
  if (idx >= 0 && idx < TIME_SLOTS.length - 1) {
    return TIME_SLOTS[idx + 1].value;
  }
  return TIME_SLOTS[TIME_SLOTS.length - 1].value;
}

export function serializeScheduleSlots(slots: ScheduleSlot[]): {
  daysOfWeek: string;
  startTime: string;
  endTime: string;
  room: string;
  sessionsPerWeek: number;
} {
  const valid = slots.filter((s) => s.day && s.startTime && s.endTime);
  const daysOfWeek = valid
    .map(
      (s) =>
        `${s.day} (${s.startTime}-${s.endTime}${s.room ? ` | ${s.room}` : ""})`
    )
    .join(", ");

  return {
    daysOfWeek,
    startTime: valid[0]?.startTime || "08:30",
    endTime: valid[0]?.endTime || "09:30",
    room: valid[0]?.room || "",
    sessionsPerWeek: valid.length || 1,
  };
}
