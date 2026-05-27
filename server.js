import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";

import app from "./src/app.js"; // 👈 IMPORT YOUR REAL APP

const server = http.createServer(app);

/* SOCKET SETUP */
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  },
});

app.set("io", io);

io.on("connection", (socket) => {
  console.log("🟢 connected:", socket.id);
});

server.listen(5000, () => {
  console.log("Server running on port 5000");
});