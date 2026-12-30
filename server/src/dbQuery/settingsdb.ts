
import { prisma } from "../config/prisma.js";

export interface UpdateAppSettingsInput {
  application_name?: string;
  support_email?: string | null;
  default_ticket_priority?: string;
  customer_ticket_editing?: boolean;
}

export async function getAppSettings() {
  return prisma.appSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {},
  });
}

export async function updateAppSettings(data: UpdateAppSettingsInput) {
  return prisma.appSettings.update({
    where: { id: 1 },
    data,
  });
}
