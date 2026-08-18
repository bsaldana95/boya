"use client";

import { useEffect } from "react";
import { registrarSW } from "@/lib/push-cliente";

// Registra el service worker en todas las páginas (offline + push)
export function RegistroSW() {
  useEffect(() => {
    registrarSW();
  }, []);
  return null;
}
