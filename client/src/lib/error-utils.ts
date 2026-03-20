export function getUserFriendlyErrorMessage(error: Error | unknown): string {
  if (!(error instanceof Error)) return "An unexpected error occurred. Please try again.";

  const msg = error.message.toLowerCase();

  if (msg.includes("failed to fetch") || msg.includes("networkerror") || msg.includes("network")) {
    return "Network error. Please check your connection and try again.";
  }
  if (msg.includes("401") || msg.includes("unauthorized")) {
    return "Your session has expired. Please log in again.";
  }
  if (msg.includes("403") || msg.includes("forbidden")) {
    return "You don't have permission to perform this action.";
  }
  if (msg.includes("404") || msg.includes("not found")) {
    return "The requested item could not be found.";
  }
  if (msg.includes("409") || msg.includes("conflict") || msg.includes("already exists")) {
    return "This action conflicts with existing data. Please refresh and try again.";
  }
  if (msg.includes("422") || msg.includes("validation")) {
    return "Some information was invalid. Please check your input and try again.";
  }
  if (msg.includes("429") || msg.includes("rate limit") || msg.includes("too many")) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (msg.includes("500") || msg.includes("internal server")) {
    return "A server error occurred. Please try again in a moment.";
  }
  if (msg.includes("502") || msg.includes("503") || msg.includes("504") || msg.includes("timeout")) {
    return "The server is temporarily unavailable. Please try again shortly.";
  }
  if (msg.includes("insufficient") && msg.includes("fund")) {
    return "Insufficient funds. Please top up your wallet and try again.";
  }
  if (msg.includes("payment") && (msg.includes("fail") || msg.includes("decline"))) {
    return "Payment could not be processed. Please check your payment method and try again.";
  }
  if (msg.includes("promo") || msg.includes("coupon")) {
    return "The promo code is invalid or has expired.";
  }

  try {
    const parsed = JSON.parse(error.message);
    if (parsed.error && typeof parsed.error === "string") {
      return parsed.error;
    }
    if (parsed.message && typeof parsed.message === "string") {
      return parsed.message;
    }
  } catch {
  }

  const statusMatch = error.message.match(/^\d{3}:\s*(.+)/);
  if (statusMatch) {
    try {
      const parsed = JSON.parse(statusMatch[1]);
      if (parsed.error) return parsed.error;
      if (parsed.message) return parsed.message;
    } catch {
      return statusMatch[1];
    }
  }

  return "Something went wrong. Please try again.";
}
