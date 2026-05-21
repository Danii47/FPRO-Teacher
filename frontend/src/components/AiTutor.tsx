import { useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { useAppStore } from '../store/useAppStore';
import { socket } from '../socket/socketClient';

export default function AiTutor() {
  const { aiMessage, isAiThinking, setAiState, appendAiMessage } = useAppStore();

  useEffect(() => {
    socket.on('ai_status', (data: { thinking: boolean }) => {
      setAiState(data.thinking, "");
    });

    socket.on('ai_chunk', (chunk: string) => {
      appendAiMessage(chunk);
    });

    socket.on('ai_message_done', () => {
      setAiState(false, useAppStore.getState().aiMessage);
    });

    return () => {
      socket.off('ai_status');
      socket.off('ai_chunk');
      socket.off('ai_message_done');
    };
  }, []);

  return (
    <div className="flex-1 bg-slate-900/80 rounded-2xl border border-indigo-500/20 shadow-lg shadow-indigo-500/5 flex flex-col overflow-hidden relative group">
      <div className="absolute inset-0 bg-linear-to-b from-indigo-500/5 to-transparent pointer-events-none"></div>
      <div className="h-11 border-b border-white/5 flex items-center px-4 shrink-0 bg-slate-900/50 backdrop-blur">
        <span className="text-sm font-semibold text-indigo-300 flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path></svg>
          Tutor IA
        </span>
      </div>
      <div className="p-5 flex-1 overflow-y-auto text-slate-300 text-sm leading-relaxed z-10">
        <div className="flex gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
            🤖
          </div>
          <div className="bg-slate-800/50 border border-white/5 p-4 rounded-2xl rounded-tl-none w-full prose prose-invert prose-sm max-w-none">
            {isAiThinking && !aiMessage ? (
              <div className="flex items-center gap-2 text-indigo-400">
                <span className="animate-bounce">●</span>
                <span className="animate-bounce delay-100">●</span>
                <span className="animate-bounce delay-200">●</span>
                <span className="ml-2 font-medium">Analizando código...</span>
              </div>
            ) : aiMessage ? (
              <ReactMarkdown>{aiMessage}</ReactMarkdown>
            ) : (
              <p>Escribe tu código y pulsa <strong className="text-emerald-400">Ejecutar</strong>. Lo analizaré buscando fallos de buenas prácticas y luego lo ejecutaré en la consola inferior.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}