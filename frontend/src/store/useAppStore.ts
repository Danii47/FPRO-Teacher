import { create } from "zustand";

interface AppState {
  code: string;
  setCode: (code: string) => void;

  isRunning: boolean;
  setIsRunning: (isRunning: boolean) => void;

  aiMessage: string | null;
  isAiThinking: boolean;
  setAiState: (isThinking: boolean, message?: string | null) => void;
  appendAiMessage: (chunk: string) => void;

  isWaitingForInput: boolean;
  setIsWaitingForInput: (isWaiting: boolean) => void;
}

const defaultCode = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.println("¡Hola! ¿Cómo te llamas?");
        String nombre = sc.nextLine();
        System.out.println("Encantado, " + nombre + "!");
    }
}
`;

export const useAppStore = create<AppState>((set) => ({
  code: defaultCode,
  setCode: (code) => set({ code }),

  isRunning: false,
  setIsRunning: (isRunning) => set({ isRunning }),

  aiMessage: null,
  isAiThinking: false,
  setAiState: (isThinking, message = null) =>
    set({ isAiThinking: isThinking, aiMessage: message }),
  appendAiMessage: (chunk) =>
    set((state) => ({
      aiMessage: (state.aiMessage || "") + chunk,
      isAiThinking: false,
    })),

  isWaitingForInput: false,
  setIsWaitingForInput: (isWaiting) => set({ isWaitingForInput: isWaiting }),
}));
