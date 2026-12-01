"use client";
import { useRef, useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

/** Laddar upp en fil till Supabase Storage. bucket 'media' ger publik URL, 'internal' ger lagringssökväg. */
export function UploadButton({ bucket, prefix, onUploaded, accept = "image/*", label = "Ladda upp bild", multiple, size = "sm", variant = "outline" }: {
  bucket: "media" | "internal"; prefix: string; onUploaded: (result: { path: string; url: string | null; name: string }) => void | Promise<void>;
  accept?: string; label?: string; multiple?: boolean; size?: "sm" | "default"; variant?: "outline" | "default" | "secondary" | "ghost";
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function onChange(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const sb = createClient();
    try {
      for (const file of Array.from(files)) {
        if (file.size > (bucket === "media" ? 10 : 50) * 1024 * 1024) { toast.error(`${file.name} är för stor`); continue; }
        const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        const path = `${prefix}/${crypto.randomUUID()}.${ext}`;
        const { error } = await sb.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
        if (error) { toast.error(`Uppladdning misslyckades: ${error.message}`); continue; }
        const url = bucket === "media" ? sb.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
        await onUploaded({ path, url, name: file.name });
      }
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }
  return (
    <>
      <input ref={ref} type="file" accept={accept} multiple={multiple} hidden onChange={(e) => onChange(e.target.files)} />
      <Button type="button" size={size} variant={variant} disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />} {label}
      </Button>
    </>
  );
}
