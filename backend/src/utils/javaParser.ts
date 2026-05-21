export function extractClassName(code: string): string {
  const match = code.match(/public\s+class\s+([A-Za-z0-9_]+)/);
  return match ? match[1] : "Main";
}
