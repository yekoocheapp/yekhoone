"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { DEFAULT_SITE_CONFIG, type SiteConfigData } from "@/lib/cms/siteConfigSchema";

export interface CmsConfigContextValue {
  config: SiteConfigData;
  isDraftPreview: boolean;
  versionNumber: number;
  source: "published" | "draft" | "default";
  /** Populated strictly on the server ONLY when the current session belongs to an authenticated admin. Always null for public visitors. */
  adminPanelPath: string | null;
  refreshConfig: () => Promise<void>;
}

const CmsConfigContext = createContext<CmsConfigContextValue>({
  config: DEFAULT_SITE_CONFIG,
  isDraftPreview: false,
  versionNumber: 1,
  source: "default",
  adminPanelPath: null,
  refreshConfig: async () => {},
});

interface CmsConfigProviderProps {
  initialConfig: SiteConfigData;
  isDraftPreview: boolean;
  versionNumber: number;
  source: "published" | "draft" | "default";
  adminPanelPath?: string | null;
  children: React.ReactNode;
}

export function CmsConfigProvider({
  initialConfig,
  isDraftPreview: initialDraft,
  versionNumber: initialVersion,
  source: initialSource,
  adminPanelPath = null,
  children,
}: CmsConfigProviderProps) {
  const [config, setConfig] = useState<SiteConfigData>(initialConfig);
  const [isDraftPreview, setIsDraftPreview] = useState<boolean>(initialDraft);
  const [versionNumber, setVersionNumber] = useState<number>(initialVersion);
  const [source, setSource] = useState<"published" | "draft" | "default">(initialSource);

  const refreshConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/cms/site-config", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data.config) {
        setConfig(data.config);
        setIsDraftPreview(Boolean(data.isDraftPreview));
        if (typeof data.versionNumber === "number") setVersionNumber(data.versionNumber);
        if (data.source === "published" || data.source === "draft" || data.source === "default") {
          setSource(data.source);
        }
      }
    } catch {
      // Keep current rendered config on transient network error
    }
  }, []);

  return (
    <CmsConfigContext.Provider
      value={{
        config,
        isDraftPreview,
        versionNumber,
        source,
        adminPanelPath,
        refreshConfig,
      }}
    >
      {children}
    </CmsConfigContext.Provider>
  );
}

export function useCmsConfig(): CmsConfigContextValue {
  return useContext(CmsConfigContext);
}
