import prisma from "../lib/prisma.js";

const createAuditLog = async ({
  userId,
  action,
  entityType,
  entityId,
  metadata,
  ipAddress,
  deviceInfo,
}) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId,
        metadata,
        ipAddress,
        deviceInfo,
      },
    });
  } catch (error) {
    console.error("Audit log failed:", error);
  }
};

export default createAuditLog;