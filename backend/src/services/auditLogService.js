
export async function logAuditEvent(db, {
  userId,
  action,
  entityType,
  entityId,
  details = null,
  ipAddress = null,
}) {
  return db.auditLog.create({
    data: {
      userId,
      action,
      entityType,
      entityId,
      details,
      ipAddress,
    },
  });
}
