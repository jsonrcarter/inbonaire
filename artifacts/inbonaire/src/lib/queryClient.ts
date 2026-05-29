import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

let _viewMode: 'admin' | 'consumer' = 'admin';

export function setApiViewMode(mode: 'admin' | 'consumer') {
  _viewMode = mode;
}

function getViewModeHeaders(): Record<string, string> {
  return _viewMode === 'consumer' ? { 'X-View-Mode': 'consumer' } : {};
}

function handlePasswordChangeRequired(status: number, body: string) {
  if (status === 403) {
    try {
      const parsed = JSON.parse(body);
      if (parsed?.error === 'PASSWORD_CHANGE_REQUIRED') {
        if (window.location.pathname !== '/change-password') {
          window.location.href = '/change-password';
        }
        throw new Error('PASSWORD_CHANGE_REQUIRED');
      }
    } catch (e: any) {
      if (e?.message === 'PASSWORD_CHANGE_REQUIRED') throw e;
    }
  }
}

/**
 * Parse a 429 response, show a user-friendly toast, and throw a structured error.
 * No-ops if status is not 429.
 */
function handleRateLimit(status: number, body: string, retryAfterHeader: string | null): void {
  if (status !== 429) return;

  let retryAfter = parseInt(retryAfterHeader ?? '60', 10);
  let message = 'Too many requests. Please try again later.';

  try {
    const parsed = JSON.parse(body);
    if (typeof parsed?.retryAfter === 'number') retryAfter = parsed.retryAfter;
    if (typeof parsed?.message === 'string' && parsed.message) message = parsed.message;
  } catch {
    // body wasn't JSON — use defaults above
  }

  const userMessage = retryAfter > 0 && retryAfter < 3600
    ? `${message} (retry in ${retryAfter}s)`
    : message;

  toast({
    title: 'Too many requests',
    description: userMessage,
    variant: 'destructive',
  });

  throw new Error(userMessage);
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    handlePasswordChangeRequired(res.status, text);
    handleRateLimit(res.status, text, res.headers.get('Retry-After'));
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: any
): Promise<Response> {
  const options: RequestInit = {
    method,
    credentials: 'include',
    headers: {
      "Content-Type": "application/json",
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      ...getViewModeHeaders(),
    },
  };

  if (data) {
    options.body = JSON.stringify(data);
  }

  const response = await fetch(url, options);

  if (!response.ok) {
    const errorText = await response.text();
    handleRateLimit(response.status, errorText, response.headers.get('Retry-After'));
    throw new Error(errorText || `HTTP error! status: ${response.status}`);
  }

  return response;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const response = await fetch(queryKey[0] as string, {
      credentials: "include",
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        ...getViewModeHeaders(),
      }
    });

    if (response.status === 401) {
      if (unauthorizedBehavior === "returnNull") {
        return null;
      }
      throw new Error("Unauthorized");
    }

    if (!response.ok) {
      const body = await response.text();
      handlePasswordChangeRequired(response.status, body);
      handleRateLimit(response.status, body, response.headers.get('Retry-After'));
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const contentType = response.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      return response.json();
    }
    return response.text();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
