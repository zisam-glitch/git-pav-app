import "@testing-library/react-native";
import { QueryClient, type QueryClientConfig } from "@tanstack/react-query";

const clients = new Set<QueryClient>();

export function createTestQueryClient(config: QueryClientConfig = {}): QueryClient {
  // Cache expiry is outside these tests. In particular, mutation cache clear
  // does not cancel the timers left behind by completed mutations.
  const client = new QueryClient({
    ...config,
    defaultOptions: {
      ...config.defaultOptions,
      queries: { gcTime: Infinity, ...config.defaultOptions?.queries },
      mutations: { gcTime: Infinity, ...config.defaultOptions?.mutations },
    },
  });
  clients.add(client);
  return client;
}

// Testing Library registers its unmount before this cache cleanup.
afterEach(() => {
  for (const client of clients) client.clear();
  clients.clear();
});
