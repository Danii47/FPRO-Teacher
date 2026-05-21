import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import { handleConnection } from "./socket/socketHandler";
import { DockerService } from "./docker/DockerService";

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

io.on("connection", handleConnection);

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, async () => {
  console.log(`🚀 Servidor orquestador corriendo en http://localhost:${PORT}`);

  await DockerService.preloadImage();
});
