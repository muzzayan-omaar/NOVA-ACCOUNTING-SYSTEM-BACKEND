import prisma from "./lib/prisma.js";

async function fixRole() {
  await prisma.user.update({
    where: { email: "owner@test.com" },
    data: { role: "OWNER" },
  });

  console.log("✅ Role updated to OWNER");
}

fixRole();