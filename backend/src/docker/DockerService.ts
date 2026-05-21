import Docker from "dockerode";
import { Socket } from "socket.io";
import { PassThrough } from "stream";
import { TarBuilder } from "../utils/TarBuilder";

const docker = new Docker();

export class DockerService {
  private container: Docker.Container | null = null;
  private attachStream: NodeJS.ReadWriteStream | null = null;
  private inputDebounce: NodeJS.Timeout | null = null;

  private readonly INACTIVITY_TIMEOUT_MS = 30000;
  private readonly MAX_OUTPUT_BYTES = 50 * 1024;
  private currentOutputBytes = 0;
  private executionTimeout: NodeJS.Timeout | null = null;
  private isKilled = false;

  constructor(private socket: Socket) {}

  public static async preloadImage() {
    const imageName = "eclipse-temurin:17-jdk-alpine";
    try {
      const images = await docker.listImages();
      if (!images.some((img) => img.RepoTags?.includes(imageName))) {
        console.log(`[Docker] Descargando imagen segura...`);
        await new Promise((resolve, reject) => {
          docker.pull(imageName, (err: any, stream: any) => {
            if (err) return reject(err);
            docker.modem.followProgress(stream, resolve);
          });
        });
      }
    } catch (error) {
      console.error(`[Docker] Error precargando imagen:`, error);
    }
  }

  private resetInactivityTimeout() {
    if (this.executionTimeout) clearTimeout(this.executionTimeout);
    this.executionTimeout = setTimeout(() => {
      this.isKilled = true;
      this.socket.emit(
        "output",
        "\r\n\x1b[31m[ERROR] Tiempo de inactividad excedido (30s) o bucle infinito mudo. Ejecución abortada.\x1b[0m\r\n",
      );
      this.cleanup(true);
    }, this.INACTIVITY_TIMEOUT_MS);
  }

  async executeJava(className: string, code: string) {
    try {
      this.container = await docker.createContainer({
        Image: "eclipse-temurin:17-jdk-alpine",
        Cmd: ["sh", "-c", `javac ${className}.java && java ${className}`],
        WorkingDir: "/app",
        Tty: false,
        OpenStdin: true,
        StdinOnce: false,
        HostConfig: {
          Memory: 256 * 1024 * 1024,
          CpuQuota: 50000,
          NetworkMode: "none",
          PidsLimit: 50,
          CapDrop: ["ALL"],
          SecurityOpt: ["no-new-privileges"],
        },
      });

      const tarBuffer = await TarBuilder.createJavaArchive(className, code);
      await this.container.putArchive(tarBuffer, { path: "/app" });

      this.attachStream = await this.container.attach({
        stream: true,
        stdin: true,
        stdout: true,
        stderr: true,
        hijack: true,
      });

      const stdout = new PassThrough();
      const stderr = new PassThrough();

      this.container.modem.demuxStream(this.attachStream, stdout, stderr);

      stdout.on("data", (chunk) => this.handleOutput(chunk, false));
      stderr.on("data", (chunk) => this.handleOutput(chunk, true));

      await this.container.start();

      this.resetInactivityTimeout();

      this.container.wait().then(async (data) => {
        if (!this.isKilled) {
          this.socket.emit("execution_finished", data.StatusCode);
          await this.cleanup(false);
        }
      });
    } catch (error) {
      console.error(error);
      this.socket.emit(
        "output",
        "\x1b[31m❌ Error crítico al iniciar el entorno.\x1b[0m\r\n",
      );
      this.socket.emit("execution_finished", 1);
      await this.cleanup(true);
    }
  }

  writeInput(input: string) {
    if (this.attachStream && !this.isKilled) {
      this.resetInactivityTimeout();

      let payload = input;
      if (!payload.endsWith("\n") && !payload.endsWith("\r")) {
        payload += "\n";
      }

      this.attachStream.write(Buffer.from(payload, "utf-8"));
    }
  }

  private handleOutput(chunk: Buffer, isError: boolean) {
    if (this.isKilled) return;

    this.resetInactivityTimeout();

    this.currentOutputBytes += chunk.length;
    if (this.currentOutputBytes > this.MAX_OUTPUT_BYTES) {
      this.isKilled = true;
      this.socket.emit(
        "output",
        "\r\n\x1b[31m[ERROR] El programa ha generado demasiada salida de texto (Bucle infinito de Print?). Ejecución abortada.\x1b[0m\r\n",
      );
      this.cleanup(true);
      return;
    }

    const text = chunk.toString("utf-8");
    const formatted = isError ? `\x1b[31m${text}\x1b[0m` : text;
    this.socket.emit("output", formatted.replace(/\n/g, "\r\n"));

    if (this.inputDebounce) clearTimeout(this.inputDebounce);
    this.inputDebounce = setTimeout(() => {
      if (this.container && !this.isKilled) {
        this.socket.emit("waiting_for_input");
      }
    }, 200);
  }

  async cleanup(wasKilled: boolean = false) {
    try {
      if (this.executionTimeout) clearTimeout(this.executionTimeout);
      if (this.inputDebounce) clearTimeout(this.inputDebounce);

      if (wasKilled) {
        this.socket.emit("execution_finished", 1);
      }

      if (this.container) {
        const c = this.container;
        this.container = null;
        await c.kill().catch(() => {});
        await c.remove({ force: true }).catch(() => {});
      }
    } catch (e) {
      console.error("Error limpiando contenedor:", e);
    }
  }
}
