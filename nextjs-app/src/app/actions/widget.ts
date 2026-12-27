"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { isHexColor } from "@/lib/color";
import { db } from "@/lib/db";

export async function updateWidgetTheme(formData: FormData): Promise<{ error?: string }> {
  const session = await getSession();
  if (!session || session.role !== "OWNER") return { error: "Only the workspace owner can change this." };

  const botName = (formData.get("botName") as string)?.trim();
  const accentColor = (formData.get("accentColor") as string)?.trim();
  const welcomeMessage = (formData.get("welcomeMessage") as string)?.trim();

  if (!botName || !welcomeMessage) return { error: "Add a name and a welcome message." };
  if (!accentColor || !isHexColor(accentColor)) return { error: "Enter the colour as a hex code, like #0e6ba8." };

  await db.organization.update({
    where: { id: session.orgId },
    data: { widgetTheme: { botName, accentColor, welcomeMessage } },
  });

  revalidatePath("/dashboard", "layout");
  return {};
}
