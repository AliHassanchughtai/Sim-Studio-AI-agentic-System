export function calculator(expression: string) {
  // Very small, safe-ish eval: only numbers, spaces and operators
  if (!/^[0-9+\-*/().\s]+$/.test(expression)) {
    return { error: "Invalid expression." };
  }
  try {
    // eslint-disable-next-line no-new-func
    const result = Function(`"use strict"; return (${expression});`)();
    return { expression, result };
  } catch (e: any) {
    return { error: e?.message ?? String(e) };
  }
}

export function now() {
  const d = new Date();
  return {
    iso: d.toISOString(),
    locale: d.toLocaleString(),
    epochMs: d.getTime()
  };
}
