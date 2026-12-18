import api from "./api";

export interface NotificationItem {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  relatedEntityId?: number | null;
  isRead: boolean;
  createdAt: string;
}

export async function getNotifications(): Promise<NotificationItem[]> {
  const res = await api.get<NotificationItem[]>("/notifications");
  return Array.isArray(res.data) ? res.data : [];
}

export async function markNotificationAsRead(
  id: number
): Promise<NotificationItem> {
  const res = await api.patch<NotificationItem>(`/notifications/${id}/read`);
  return res.data;
}

export async function markAllNotificationsAsRead(): Promise<void> {
  await api.patch("/notifications/read-all");
}
