"use client";

import React from "react";
import type { ModuleId } from "@yekhoone/shared";
import { useModules } from "@/context/ModulesContext";

interface ModuleSlotProps {
  moduleId: ModuleId;
  requireWrite?: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export default function ModuleSlot({
  moduleId,
  requireWrite = false,
  fallback = null,
  children,
}: ModuleSlotProps) {
  const { getModuleAccess } = useModules();
  const access = getModuleAccess(moduleId, { write: requireWrite });
  if (!access.allowed) return <>{fallback}</>;
  return <>{children}</>;
}
