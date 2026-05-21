import { useEffect } from 'react';
import Editor, { useMonaco } from '@monaco-editor/react';
import { useAppStore } from '../store/useAppStore';

const oneDarkProTheme = {
  base: 'vs-dark' as const,
  inherit: true,
  rules: [
    { token: '', background: '282c34' },
    { token: 'comment', foreground: '5c6370', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'c678dd', fontStyle: 'bold' },
    { token: 'string', foreground: '98c379', fontStyle: 'bold' },
    { token: 'number', foreground: 'd19a66', fontStyle: 'bold' },
    { token: 'type', foreground: 'e5c07b', fontStyle: 'bold' },
  ],
  colors: {
    'editor.background': '#282c34',
    'editor.foreground': '#abb2bf',
    'editorCursor.foreground': '#528bff',
    'editor.lineHighlightBackground': '#2c313c',
    'editorLineNumber.foreground': '#495162',
    'editorIndentGuide.background': '#3b4048',
  }
};

export default function CodeEditor() {
  const { code, setCode } = useAppStore();
  const monaco = useMonaco();

  useEffect(() => {
    if (monaco) {
      monaco.editor.defineTheme('oneDarkPro', oneDarkProTheme);
      monaco.editor.setTheme('oneDarkPro');
    }
  }, [monaco]);

  return (
    <div className="h-full w-full rounded-md overflow-hidden border border-gray-700">
      <Editor
        height="100%"
        defaultLanguage="java"
        value={code}
        theme="oneDarkPro"
        onChange={(value) => setCode(value || '')}
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
          padding: { top: 16 },
          scrollBeyondLastLine: false,
          smoothScrolling: true,
        }}
      />
    </div>
  );
}