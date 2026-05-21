import tar from "tar-stream";

export class TarBuilder {
  static createJavaArchive(className: string, code: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const pack = tar.pack();

      pack.entry({ name: `${className}.java` }, code, (err) => {
        if (err) return reject(err);
        pack.finalize();
      });

      const chunks: Buffer[] = [];
      pack.on("data", (chunk) => chunks.push(chunk));
      pack.on("end", () => resolve(Buffer.concat(chunks)));
      pack.on("error", reject);
    });
  }
}
