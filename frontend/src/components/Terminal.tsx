import { useEffect, useRef } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { useAppStore } from '../store/useAppStore';
import { socket } from '../socket/socketClient';

export default function Terminal() {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const { isWaitingForInput, setIsWaitingForInput, isRunning } = useAppStore();

  useEffect(() => {
    if (!terminalRef.current) return;

    const term = new XTerm({
      theme: {
        background: '#0d1117',
        foreground: '#e6edf3',
        cursor: '#58a6ff',
        selectionBackground: '#388bfd40',
      },
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      fontSize: 14,
      cursorBlink: true,
      disableStdin: true,
      scrollback: 1000,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);

    setTimeout(() => {
      fitAddon.fit();
    }, 100);

    term.writeln('\x1b[38;5;39m🚀 Terminal Interactiva Java Iniciada\x1b[0m');
    term.writeln('');

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    const handleResize = () => {
      if (fitAddonRef.current) {
        fitAddonRef.current.fit();
      }
    };
    window.addEventListener('resize', handleResize);

    let currentInput = '';

    socket.on('output', (data: string) => {
      term.write(data);
      term.scrollToBottom();
      setIsWaitingForInput(false);
    });

    socket.on('waiting_for_input', () => {
      setIsWaitingForInput(true);
    });

    term.onData((e) => {
      if (!xtermRef.current?.options.disableStdin) {
        if (e === '\r') {
          socket.emit('input', currentInput);
          term.write('\r\n');
          currentInput = '';
          setIsWaitingForInput(false);
        } else if (e === '\u007F') {
          if (currentInput.length > 0) {
            currentInput = currentInput.slice(0, -1);
            term.write('\b \b');
          }
        } else {
          currentInput += e;
          term.write(e);
        }
      }
    });

    return () => {
      window.removeEventListener('resize', handleResize);
      socket.off('output');
      socket.off('waiting_for_input');
      term.dispose();
    };
  }, []);

  useEffect(() => {
    if (xtermRef.current) {
      xtermRef.current.options.disableStdin = !isWaitingForInput;
    }
  }, [isWaitingForInput]);

  useEffect(() => {
    if (isRunning && xtermRef.current) {
      xtermRef.current.reset();

      if (fitAddonRef.current) {
        setTimeout(() => fitAddonRef.current?.fit(), 10);
      }
    }
  }, [isRunning]);

  return (
    <div className="absolute inset-2 bg-[#0d1117] rounded-xl overflow-hidden p-3 shadow-inner">
      <div ref={terminalRef} className="h-full w-full" />
    </div>
  );
}