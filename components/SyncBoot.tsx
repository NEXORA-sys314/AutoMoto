"use client";
import { useEffect } from "react";
import { bootSync } from "./usePersonal";

/** Mounted once in the root layout: pulls cloud changes on page load. */
export default function SyncBoot() {
  useEffect(() => { bootSync(); }, []);
  return null;
}
