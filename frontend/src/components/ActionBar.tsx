import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { socket } from '../socket/socketClient';

export default function ActionBar() {
  const { code, isRunning, setIsRunning, setAiState } = useAppStore();

  useEffect(() => {
    socket.on('execution_finished', () => {
      setIsRunning(false);
    });

    return () => {
      socket.off('execution_finished');
    };
  }, []);

  const handleRunCode = () => {
    setIsRunning(true);
    setAiState(true, null);

    socket.emit('run_code', {
      code,
      exerciseDesc: "Programa de prueba libre"
    });
  };

  return (
    <button
      onClick={handleRunCode}
      disabled={isRunning}
      className={`relative overflow-hidden px-5 py-2.5 rounded-lg font-semibold flex items-center gap-2 transition-all duration-300 shadow-lg group ${isRunning
          ? 'bg-slate-800 text-slate-400 cursor-not-allowed shadow-none border border-slate-700'
          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 hover:shadow-emerald-500/25 hover:-translate-y-0.5 border border-transparent'
        }`}
    >
      {isRunning ? (
        <>
          <span className="animate-spin inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full"></span>
          <span>Ejecutando...</span>
        </>
      ) : (
        <>
          <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
          <span>Ejecutar Código</span>
        </>
      )}
    </button>
  );
}