/**
 * Hook for API Tester with history and environments
 */
import { useCallback, useMemo } from 'react';

import { useLiveQuery } from 'dexie-react-hooks';

import { type DbApiRequest, type DbEnvironment, db } from '../db/indexedDb';

export interface ApiRequest {
  id: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  response?: {
    status: number;
    statusText: string;
    headers: Record<string, string>;
    body: string;
    time: number;
  };
  createdAt: Date;
}

export interface Environment {
  id: string;
  name: string;
  variables: Record<string, string>;
  isActive: boolean;
  createdAt: Date;
}

const MAX_HISTORY = 50;

export const useApiTester = () => {
  // Live queries for reactive data
  const requests = useLiveQuery(
    () =>
      db.apiRequests
        .orderBy('createdAt')
        .reverse()
        .limit(MAX_HISTORY)
        .toArray(),
    [],
    []
  );

  const environments = useLiveQuery(
    () => db.environments.orderBy('createdAt').toArray(),
    [],
    []
  );

  // Get active environment
  const activeEnvironment = useMemo(() => {
    return environments?.find((env) => env.isActive) ?? null;
  }, [environments]);

  // Replace variables in string (e.g., {{baseUrl}} -> https://api.example.com)
  const replaceVariables = useCallback(
    (text: string): string => {
      if (!activeEnvironment) return text;

      let result = text;
      for (const [key, value] of Object.entries(activeEnvironment.variables)) {
        result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
      }
      return result;
    },
    [activeEnvironment]
  );

  // Save request to history
  const saveRequest = useCallback(
    async (request: Omit<ApiRequest, 'id' | 'createdAt'>) => {
      const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const newRequest: DbApiRequest = {
        ...request,
        id,
        createdAt: new Date(),
      };

      await db.apiRequests.add(newRequest);

      // Clean up old requests if over limit
      const count = await db.apiRequests.count();
      if (count > MAX_HISTORY) {
        const oldestRequests = await db.apiRequests
          .orderBy('createdAt')
          .limit(count - MAX_HISTORY)
          .toArray();
        await db.apiRequests.bulkDelete(oldestRequests.map((r) => r.id));
      }

      return id;
    },
    []
  );

  // Delete request from history
  const deleteRequest = useCallback(async (id: string) => {
    await db.apiRequests.delete(id);
  }, []);

  // Clear all history
  const clearHistory = useCallback(async () => {
    await db.apiRequests.clear();
  }, []);

  // Add environment
  const addEnvironment = useCallback(
    async (name: string, variables: Record<string, string>) => {
      const id = `env-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const newEnv: DbEnvironment = {
        id,
        name,
        variables,
        isActive: false,
        createdAt: new Date(),
      };

      await db.environments.add(newEnv);
      return id;
    },
    []
  );

  // Update environment
  const updateEnvironment = useCallback(
    async (
      id: string,
      updates: Partial<Omit<Environment, 'id' | 'createdAt'>>
    ) => {
      await db.environments.update(id, updates);
    },
    []
  );

  // Delete environment
  const deleteEnvironment = useCallback(async (id: string) => {
    await db.environments.delete(id);
  }, []);

  // Set active environment
  const setActiveEnvironment = useCallback(async (id: string | null) => {
    // Deactivate all
    await db.environments.toCollection().modify({ isActive: false });

    // Activate selected
    if (id) {
      await db.environments.update(id, { isActive: true });
    }
  }, []);

  return {
    requests: requests ?? [],
    environments: environments ?? [],
    activeEnvironment,
    replaceVariables,
    saveRequest,
    deleteRequest,
    clearHistory,
    addEnvironment,
    updateEnvironment,
    deleteEnvironment,
    setActiveEnvironment,
  };
};
