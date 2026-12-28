"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_MODULE_STATES,
  type ModuleAccessResult,
  type ModuleId,
  type ModuleStateMap,
  evaluateModuleAccess,
} from "@yekhoone/shared";

export interface ModulesContextValue {
  modules: ModuleStateMap;
  version: number;
  isAdmin: boolean;
  getModuleAccess: (
    moduleId: ModuleId,
    options?: { write?: boolean }
  ) => ModuleAccessResult;
  isModuleEnabled: (
    moduleId: ModuleId,
    options?: { write?: boolean }
  ) => boolean;
  canWriteModule: (moduleId: ModuleId) => boolean;
  refreshModules: () => Promise<void>;
}

const ModulesContext = createContext<ModulesContextValue>({
  modules: DEFAULT_MODULE_STATES,
  version: 1,
  isAdmin: false,
  getModuleAccess: (moduleId, options) =>
    evaluateModuleAccess(DEFAULT_MODULE_STATES, moduleId, options),
  isModuleEnabled: () => true,
  canWriteModule: () => true,
  refreshModules: async () => {},
});

interface ModulesProviderProps {
  initialModules: ModuleStateMap;
  initialVersion?: number;
  isAdmin?: boolean;
  children: React.ReactNode;
}

const FOCUS_REFRESH_COOLDOWN_MS = 15_000;

export function ModulesProvider({
  initialModules,
  initialVersion = 1,
  isAdmin = false,
  children,
}: ModulesProviderProps) {
  const [modules, setModules] = useState<ModuleStateMap>(initialModules);
  const [version, setVersion] = useState<number>(initialVersion);
  const lastFetchAtRef = useRef<number>(0);

  const refreshModules = useCallback(async () => {
    try {
      const res = await fetch(`/api/modules/status?_t=${Date.now()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data.modules) {
        setModules(data.modules as ModuleStateMap);
        if (typeof data.version === "number") setVersion(data.version);
        lastFetchAtRef.current = Date.now();
      }
    } catch {
      // Keep current state on transient network error
    }
  }, []);

  useEffect(() => {
    const maybeRefresh = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastFetchAtRef.current < FOCUS_REFRESH_COOLDOWN_MS) return;
      void refreshModules();
    };
    window.addEventListener("focus", maybeRefresh);
    document.addEventListener("visibilitychange", maybeRefresh);
    return () => {
      window.removeEventListener("focus", maybeRefresh);
      document.removeEventListener("visibilitychange", maybeRefresh);
    };
  }, [refreshModules]);

  const getModuleAccess = useCallback(
    (moduleId: ModuleId, options?: { write?: boolean }) =>
      evaluateModuleAccess(modules, moduleId, {
        isAdmin,
        write: options?.write,
      }),
    [modules, isAdmin]
  );

  const isModuleEnabled = useCallback(
    (moduleId: ModuleId, options?: { write?: boolean }) =>
      getModuleAccess(moduleId, options).allowed,
    [getModuleAccess]
  );

  const canWriteModule = useCallback(
    (moduleId: ModuleId) => getModuleAccess(moduleId, { write: true }).allowed,
    [getModuleAccess]
  );

  const value = useMemo<ModulesContextValue>(
    () => ({
      modules,
      version,
      isAdmin,
      getModuleAccess,
      isModuleEnabled,
      canWriteModule,
      refreshModules,
    }),
    [modules, version, isAdmin, getModuleAccess, isModuleEnabled, canWriteModule, refreshModules]
  );

  return (
    <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>
  );
}

export function useModules(): ModulesContextValue {
  return useContext(ModulesContext);
}
