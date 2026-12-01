"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions";

/** Kör en server action med toast-feedback. */
export function useAction() {
  const [pending, start] = useTransition();
  function run<T>(fn: () => Promise<ActionResult<T>>, opts?: { success?: string; onSuccess?: (data: T | undefined) => void }) {
    start(async () => {
      try {
        const res = await fn();
        if (res.ok) {
          if (opts?.success || res.message) toast.success(res.message ?? opts?.success);
          opts?.onSuccess?.(res.data);
        } else toast.error(res.error);
      } catch (e) {
        // redirect() kastar ett specialfel som Next hanterar
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
        toast.error("Något gick fel. Försök igen.");
      }
    });
  }
  return { pending, run };
}
