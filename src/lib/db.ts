import { PrismaClient } from "@prisma/client";
import { createMockPrisma } from "@/lib/mock-prisma";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  fallbackClient: PrismaClient | undefined;
  mockWarned?: boolean;
};

const TRANSIENT_PRISMA_CODES = new Set([
  "P1000",
  "P1001",
  "P1002",
  "P1003",
  "P1008",
  "P1010",
  "P1011",
  "P1017",
  "P2024",
]);

function isTransientDbMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("connectionreset") ||
    lower.includes("connection reset by peer") ||
    lower.includes("econnreset") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("epipe") ||
    lower.includes("etimedout") ||
    lower.includes("broken pipe") ||
    lower.includes("server has closed the connection") ||
    lower.includes("connection closed") ||
    lower.includes("error in postgresql connection") ||
    lower.includes("can't reach database server") ||
    lower.includes("socket hang up") ||
    lower.includes("code: 104") ||
    lower.includes("prismaclientinitializationerror") ||
    lower.includes("authentication failed")
  );
}

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { name?: unknown; code?: unknown; message?: unknown; cause?: unknown };
  if (
    record.name === "PrismaClientInitializationError" ||
    record.name === "PrismaClientRustPanicError"
  ) {
    return true;
  }
  if (typeof record.code === "string" && TRANSIENT_PRISMA_CODES.has(record.code)) {
    return true;
  }
  if (typeof record.message === "string" && isTransientDbMessage(record.message)) {
    return true;
  }
  if (record.cause && isTransientDbError(record.cause)) {
    return true;
  }
  return false;
}

function getFallbackClient(reason?: unknown): PrismaClient {
  if (!globalForPrisma.fallbackClient) {
    globalForPrisma.fallbackClient = createMockPrisma();
    if (!globalForPrisma.mockWarned) {
      const detail = reason instanceof Error ? reason.message.split("\n")[0] : "unreachable";
      console.warn(
        `[db] PostgreSQL unavailable (${detail}) — falling back to pre-seeded in-memory database`
      );
      globalForPrisma.mockWarned = true;
    }
  }
  return globalForPrisma.fallbackClient;
}

function normalizeDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has("connect_timeout")) {
      parsed.searchParams.set("connect_timeout", "10");
    }
    if (!parsed.searchParams.has("pool_timeout")) {
      parsed.searchParams.set("pool_timeout", "15");
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createResilientPrismaProxy(client: PrismaClient): PrismaClient {
  let reconnectInFlight: Promise<void> | null = null;

  const reconnect = async (attempt: number) => {
    if (!reconnectInFlight) {
      reconnectInFlight = (async () => {
        try {
          await client.$disconnect().catch(() => {});
          await sleep(attempt === 0 ? 150 : 300);
          await client.$connect().catch(() => {});
        } finally {
          reconnectInFlight = null;
        }
      })();
    }
    await reconnectInFlight;
  };

  const executeWithRetry = async <T>(
    invoke: () => Promise<T>,
    fallbackInvoke: () => Promise<T>
  ): Promise<T> => {
    if (globalForPrisma.fallbackClient) {
      return fallbackInvoke();
    }
    const maxRetries = 1;
    for (let attempt = 0; ; attempt++) {
      try {
        return await invoke();
      } catch (err) {
        if (isTransientDbError(err)) {
          if (attempt < maxRetries && !globalForPrisma.fallbackClient) {
            await reconnect(attempt);
            if (!globalForPrisma.fallbackClient) continue;
          }
          getFallbackClient(err);
          client.$disconnect().catch(() => {});
          return fallbackInvoke();
        }
        throw err;
      }
    }
  };

  const wrapPrismaPromise = <T>(
    initialPromise: Promise<T> | null,
    recreate: () => Promise<T>,
    fallbackInvoke: () => Promise<T>
  ): Promise<T> => {
    if (initialPromise) initialPromise.catch(() => {});
    let usedInitial = false;
    const run = () =>
      executeWithRetry(() => {
        if (initialPromise && !usedInitial) {
          usedInitial = true;
          return initialPromise;
        }
        return recreate();
      }, fallbackInvoke);

    const anchor = initialPromise ?? Promise.resolve(undefined as unknown as T);
    return new Proxy(anchor, {
      get(target, prop, receiver) {
        if (prop === "then") {
          return (
            onFulfilled?: ((value: T) => unknown) | null,
            onRejected?: ((reason: unknown) => unknown) | null
          ) => run().then(onFulfilled, onRejected);
        }
        if (prop === "catch") {
          return (onRejected?: ((reason: unknown) => unknown) | null) =>
            run().catch(onRejected);
        }
        if (prop === "finally") {
          return (onFinally?: (() => void) | null) => run().finally(onFinally);
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };

  const RETRYABLE_ROOT_METHODS = new Set([
    "$queryRaw",
    "$queryRawUnsafe",
    "$executeRaw",
    "$executeRawUnsafe",
    "$transaction",
  ]);

  const invokeRootFallback = async (prop: string, args: unknown[]): Promise<unknown> => {
    const fb = getFallbackClient();
    if (prop === "$executeRawUnsafe" || prop === "$executeRaw") return 0;
    if (prop === "$queryRawUnsafe" || prop === "$queryRaw") return [];
    const fn = (fb as unknown as Record<string, unknown>)[prop];
    if (typeof fn === "function") {
      return (fn as (...a: unknown[]) => Promise<unknown>).apply(fb, args);
    }
    return undefined;
  };

  const modelDelegateCache = new Map<string | symbol, object>();

  return new Proxy(client, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);

      if (typeof prop === "string" && RETRYABLE_ROOT_METHODS.has(prop) && typeof value === "function") {
        return (...args: unknown[]) => {
          const fallbackInvoke = () => invokeRootFallback(prop, args);
          if (globalForPrisma.fallbackClient) {
            return wrapPrismaPromise(null, fallbackInvoke, fallbackInvoke);
          }
          const invoke = () => (value as (...a: unknown[]) => Promise<unknown>).apply(target, args);
          const firstResult = invoke();
          if (firstResult && typeof (firstResult as Promise<unknown>).then === "function") {
            return wrapPrismaPromise(firstResult, invoke, fallbackInvoke);
          }
          return firstResult;
        };
      }

      if (
        value &&
        typeof value === "object" &&
        typeof prop === "string" &&
        !prop.startsWith("$") &&
        !prop.startsWith("_")
      ) {
        const cached = modelDelegateCache.get(prop);
        if (cached) return cached;

        const delegateProxy = new Proxy(value as Record<string | symbol, unknown>, {
          get(delegateTarget, methodProp, delegateReceiver) {
            const method = Reflect.get(delegateTarget, methodProp, delegateReceiver);
            if (typeof method !== "function") return method;

            return (...args: unknown[]) => {
              const fallbackInvoke = async () => {
                const fb = getFallbackClient();
                const fbDelegate = (fb as unknown as Record<string, Record<string, unknown>>)[prop];
                const fbMethod = fbDelegate?.[methodProp as string];
                if (typeof fbMethod !== "function") {
                  throw new Error(`Fallback method ${prop}.${String(methodProp)} not available`);
                }
                return (fbMethod as (...a: unknown[]) => Promise<unknown>).apply(fbDelegate, args);
              };

              if (globalForPrisma.fallbackClient) {
                return wrapPrismaPromise(null, fallbackInvoke, fallbackInvoke);
              }

              const invoke = () =>
                (method as (...a: unknown[]) => Promise<unknown>).apply(delegateTarget, args);
              const firstResult = invoke();
              if (firstResult && typeof (firstResult as Promise<unknown>).then === "function") {
                return wrapPrismaPromise(firstResult, invoke, fallbackInvoke);
              }
              return firstResult;
            };
          },
        });
        modelDelegateCache.set(prop, delegateProxy);
        return delegateProxy;
      }

      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

function initDb(): PrismaClient {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (rawUrl) {
    try {
      const datasourceUrl = normalizeDatabaseUrl(rawUrl);
      const client = new PrismaClient({
        datasources: { db: { url: datasourceUrl } },
        log: [
          { level: "error", emit: "event" },
          { level: "warn", emit: "event" },
        ],
      });

      client.$on("error", (event) => {
        if (isTransientDbMessage(event.message)) {
          console.warn("[db] Transient PostgreSQL connection reset; recovering pool");
          return;
        }
        console.error("[db]", event.message);
      });

      client.$on("warn", (event) => {
        console.warn("[db]", event.message);
      });

      return createResilientPrismaProxy(client);
    } catch (err) {
      console.warn("[AI Studio] Failed to initialize PrismaClient, using in-memory fallback:", err);
    }
  }
  if (!globalForPrisma.mockWarned) {
    console.warn("[AI Studio] DATABASE_URL not configured — using pre-seeded in-memory database");
    globalForPrisma.mockWarned = true;
  }
  return createMockPrisma();
}

export const db: PrismaClient = globalForPrisma.prisma ?? initDb();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
