import { Socket } from "socket.io";
import { DockerService } from "../docker/DockerService";
import { extractClassName } from "../utils/javaParser";
import { StaticAnalyzer } from "../analyzer/StaticAnalyzer";
import { AiService } from "../ai/AiService";

export const handleConnection = (socket: Socket) => {
  let dockerService: DockerService | null = null;

  socket.on("run_code", async (data) => {
    const { code, exerciseDesc } = data;
    const className = extractClassName(code);

    if (dockerService) {
      await dockerService.cleanup();
    }

    socket.emit(
      "output",
      "\x1b[33m--- Compilando... ---\x1b[0m\r\n",
    );
    const compilationError = await StaticAnalyzer.checkCompilation(
      className,
      code,
    );

    if (compilationError) {
      socket.emit("output", "\x1b[31m❌ Error de compilación:\x1b[0m\r\n");
      socket.emit(
        "output",
        `\x1b[31m${compilationError.replace(/\n/g, "\r\n")}\x1b[0m\r\n`,
      );
      socket.emit("execution_finished", 1);

      socket.emit("ai_status", { thinking: true });
      await AiService.explainCompilationError(code, compilationError, socket);
      return;
    }

    socket.emit(
      "output",
      "\x1b[33m--- Verificando Reglas de FPRO ---\x1b[0m\r\n",
    );
    const staticErrors = await StaticAnalyzer.analyze(code);

    if (staticErrors.length > 0) {
      socket.emit(
        "output",
        "\x1b[31m❌ Análisis fallido. Revisa las indicaciones del Tutor IA.\x1b[0m\r\n",
      );
      socket.emit("execution_finished", 1);

      socket.emit("ai_status", { thinking: true });
      await AiService.explainStaticErrors(code, staticErrors, socket);
      return;
    }

    socket.emit("output", "\x1b[32m✅ Análisis superado.\x1b[0m\r\n");
    socket.emit("output", "\x1b[36m--- Iniciando Ejecución ---\x1b[0m\r\n");

    socket.emit("ai_status", { thinking: true });
    AiService.evaluateDynamicCode(
      code,
      exerciseDesc || "Programa de prueba libre",
      socket,
    );

    dockerService = new DockerService(socket);
    await dockerService.executeJava(className, code);
  });

  socket.on("input", (data) => {
    if (dockerService) {
      let cleanInput = "";

      if (typeof data === "string") {
        cleanInput = data;
      } else if (data !== null && typeof data === "object") {
        cleanInput =
          data.value || data.input || data.text || data.data || String(data);
      } else {
        cleanInput = String(data);
      }

      dockerService.writeInput(cleanInput);
    }
  });

  socket.on("disconnect", async () => {
    if (dockerService) {
      await dockerService.cleanup();
    }
  });
};
