"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthLoader } from "@/components/AuthLoader";
import { useCrypto } from "@/libs/crypto-context";

export default function Home() {
  const router = useRouter();
  const { isUnlocked, isRestoring } = useCrypto();

  useEffect(() => {
    if (isRestoring) return;
    router.replace(isUnlocked ? "/notes" : "/auth/login");
  }, [isRestoring, isUnlocked, router]);

  return <AuthLoader label="Loading CryptNotes..." />;
}
