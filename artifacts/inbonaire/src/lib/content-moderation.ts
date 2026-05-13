export function parseContentViolationError(error: any): { isContentViolation: boolean; message: string } {
  try {
    const text = error?.message || String(error);
    const jsonStr = text.replace(/^\d+:\s*/, '');
    const parsed = JSON.parse(jsonStr);
    if (parsed.contentViolation) {
      return {
        isContentViolation: true,
        message: parsed.message || "Your message contains language that isn't allowed on inBonaire. Please revise and try again.",
      };
    }
  } catch {}
  return { isContentViolation: false, message: '' };
}
