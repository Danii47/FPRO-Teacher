import { exec } from "child_process";
import fs from "fs/promises";
import path from "path";

export class StaticAnalyzer {
  static async checkCompilation(
    className: string,
    code: string,
  ): Promise<string | null> {
    const uniqueId = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const tempDir = path.join(process.cwd(), `temp_compilation_${uniqueId}`);
    const tempFilePath = path.join(tempDir, `${className}.java`);

    try {
      await fs.mkdir(tempDir, { recursive: true });
      await fs.writeFile(tempFilePath, code);

      return await new Promise((resolve) => {
        exec(
          `javac "${className}.java"`,
          { cwd: tempDir },
          (error, stdout, stderr) => {
            if (error) {
              resolve(stderr || stdout || error.message);
            } else {
              resolve(null);
            }
          },
        );
      });
    } catch (error) {
      return String(error);
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  static async analyze(code: string): Promise<string[]> {
    const tempFilePath = path.join(process.cwd(), `temp_${Date.now()}.java`);
    const javaAnalyzerPath = path.join(process.cwd(), "java-analyzer");

    try {
      await fs.writeFile(tempFilePath, code);
      return await new Promise((resolve) => {
        const classpathSeparator = process.platform === "win32" ? ";" : ":";
        const command = `java -cp "lib/*${classpathSeparator}bin" Main "${tempFilePath}"`;

        exec(command, { cwd: javaAnalyzerPath }, (error, stdout, stderr) => {
          const outputLines = stdout
            .split("\n")
            .map((l) => l.trim())
            .filter((l) => l.length > 0);
          if (outputLines.includes("SUCCESSFUL_VALIDATION")) {
            resolve([]);
          } else {
            resolve(outputLines.filter((l) => l.includes(":")));
          }
        });
      });
    } catch (error) {
      console.error(error);
      return [
        "CRITICAL_ERROR:0:Fallo al ejecutar el analizador estático local",
      ];
    } finally {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
}
