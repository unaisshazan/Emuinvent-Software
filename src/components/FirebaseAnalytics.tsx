"use client";

import { useEffect } from "react";
import {
  ensureAnonymousAuth,
  initFirebaseAnalytics,
  isFirebaseCloudSyncAvailable,
} from "@/lib/firebase";

/**
 * Analytics + anonymous Auth (needed for Firestore/Storage rules) on the client.
 */
export default function FirebaseAnalytics() {
  useEffect(() => {
    void initFirebaseAnalytics();
    if (isFirebaseCloudSyncAvailable()) {
      void ensureAnonymousAuth();
    }
  }, []);
  return null;
}
