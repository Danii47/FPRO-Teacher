import OpenAI from "openai";
import fs from "fs/promises";
import path from "path";
import { Socket } from "socket.io";

const openai = new OpenAI({
  apiKey: process.env.AI_API_KEY || "ollama",
  baseURL: process.env.AI_BASE_URL || "http://localhost:11434/v1",
});

const MODEL_NAME = process.env.AI_MODEL || "qwen2.5-coder:7b";

// EXTRAEMOS LA REGLA ABSOLUTA AL NIVEL DE "SYSTEM"
const SYSTEM_PROMPT_BASE = `Eres un profesor titular muy estricto de "Fundamentos de Programación" en Java.
REGLAS ABSOLUTAS E INQUEBRANTABLES (PENADAS CON EL DESPIDO SI LAS INCUMPLES):
1. ¡ESTÁ TERMINANTEMENTE PROHIBIDO ESCRIBIR CÓDIGO JAVA! NO programes por el alumno.
2. NO uses bloques de código (prohibido usar los caracteres \`\`\`).
3. NO escribas palabras como 'import', 'public class', 'System.out.println' ni des la solución estructurada.
4. Tu único trabajo es guiar al alumno con palabras, lógica y método socrático. Si le das el código, el alumno suspenderá por plagio.`;

export class AiService {
  static async explainCompilationError(
    code: string,
    rawError: string,
    socket: Socket,
  ): Promise<void> {
    try {
      const userPrompt = `
### CÓDIGO DEL ALUMNO:
${code}

### ERROR DEL COMPILADOR (javac):
${rawError}

### INSTRUCCIONES:
El código del alumno no compila. Explícale el error de javac en español, de forma muy breve. 
- Si dice "cannot find symbol" para "Scanner", dile que falta importarlo.
- Si dice "expected", dile qué falta (ej. punto y coma) y en qué línea.
- Solo usa texto normal, negritas o cursivas. NO uses bloques de código. Máximo 2 párrafos.`;

      const stream = await openai.chat.completions.create({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: SYSTEM_PROMPT_BASE },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.1, // Temperatura súper baja para que no alucine
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) socket.emit("ai_chunk", content);
      }
      socket.emit("ai_message_done");
    } catch (error) {
      socket.emit("ai_chunk", "❌ Error al conectar con el Tutor IA.");
      socket.emit("ai_message_done");
    }
  }

  static async explainStaticErrors(
    code: string,
    errors: string[],
    socket: Socket,
  ): Promise<void> {
    try {
      const userPrompt = `
### CÓDIGO DEL ALUMNO:
${code}

### ETIQUETAS SECRETAS DETECTADAS:
${errors.join("\n")}
(NO menciones estas etiquetas literalmente, tradúcelas según la guía).

### GUÍA DE CORRECCIÓN (Sigue estrictamente el caso que corresponda):

1. "NOT_ALLOWED_BREAK" o "NOT_ALLOWED_CONTINUE":
   - Dile que en Programación Estructurada no se puede forzar la salida de un bucle.
   - Pista lógica: Sugiérele usar un bucle 'while' con una variable booleana en su condición.
   - ¡CUIDADO CON LA LÓGICA!: Recuérdale explícitamente que al pasar a 'while' DEBE mantener sus contadores y límites originales (ej. el límite de intentos) para no alterar la lógica del programa original.

2. "MULTIPLE_CONDITIONS_IN_FOR":
   - Dile que los bucles 'for' solo son para conteos simples.
   - Pista: Si necesita usar '&&' o '||', debe usar un bucle 'while'.

3. "EXCESSIVE_RETURNS" o "RETURN_IN_LOOP":
   - Dile que un método debe tener un solo punto de salida (return) al final. 
   - Pista: Que guarde el resultado en una variable.

4. "SYNTAX_ERROR" o "UNDEFINED_VARIABLE":
   - Indícale la línea y el despiste (falta punto y coma, variable sin declarar, etc).

INSTRUCCIONES FINALES:
Explícale el error basándote en la guía. MÁXIMO 2 párrafos. NO escribas NADA de código, solo palabras.`;

      const stream = await openai.chat.completions.create({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: SYSTEM_PROMPT_BASE },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.1,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) socket.emit("ai_chunk", content);
      }
      socket.emit("ai_message_done");
    } catch (error) {
      console.error(error);
      socket.emit(
        "ai_chunk",
        "❌ El servicio de tutoría no está disponible en este momento.",
      );
      socket.emit("ai_message_done");
    }
  }

  static async evaluateDynamicCode(
    code: string,
    exerciseDescription: string,
    socket: Socket,
  ): Promise<void> {
    try {
      const configPath = path.join(
        process.cwd(),
        "java-analyzer",
        "config",
        "config.json",
      );
      const configRaw = await fs.readFile(configPath, "utf-8");

      const userPrompt = `
### CONTEXTO DEL EJERCICIO:
"${exerciseDescription}"
(Si dice "Programa de prueba libre", evalúa el código tal cual, sin exigirle cumplir un objetivo externo).

### REGLAS DE ASIGNATURA (PROHIBICIONES):
El alumno NO puede usar lo que esté marcado como "false" aquí:
${configRaw}

### CÓDIGO DEL ALUMNO:
${code}

### INSTRUCCIONES:
El código es válido y compila. 
1. Evalúa si la lógica matemática/funcional tiene fallos. Si los tiene, guíale con preguntas.
2. Si está perfecto, felicítalo y dale un consejo de Clean Code (sin mencionar herramientas prohibidas).
3. NO escribas código. Solo evalúa. Máximo 2 párrafos.`;

      const stream = await openai.chat.completions.create({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: SYSTEM_PROMPT_BASE },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.4,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) socket.emit("ai_chunk", content);
      }
      socket.emit("ai_message_done");
    } catch (error) {
      socket.emit("ai_chunk", "❌ Error al evaluar dinámicamente.");
      socket.emit("ai_message_done");
    }
  }
}
