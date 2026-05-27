import prisma from "../lib/prisma.js";
import bcrypt from "bcryptjs";

/**
 * CREATE USER (OWNER ONLY)
 */
export const createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    const exists = await prisma.user.findUnique({
      where: { email },
    });

    if (exists) {
      return res.status(400).json({ message: "User already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        storeId: req.user.storeId,
      },
    });

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create user" });
  }
};

/**
 * GET USERS (OWNER ONLY)
 */
export const getUsers = async (req, res) => {
  const users = await prisma.user.findMany({
    where: { storeId: req.user.storeId },
    orderBy: { createdAt: "desc" },
  });

  res.json(users);
};

/**
 * UPDATE USER ROLE / STATUS
 */
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body;

    const updated = await prisma.user.update({
      where: { id },
      data: {
        role,
        isActive,
      },
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: "Update failed" });
  }
};

/**
 * DELETE (SOFT DISABLE)
 */
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    res.json({ message: "User disabled" });
  } catch (err) {
    res.status(500).json({ message: "Delete failed" });
  }
};