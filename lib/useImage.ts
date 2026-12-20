"use client";

import { useEffect, useMemo, useState } from "react";
import { db } from "./db";

export function useBlobUrl(blob: Blob | undefined): string | undefined {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  return url;
}

export function useImageRecord(id: string | undefined): Blob | undefined {
  const [blob, setBlob] = useState<Blob>();
  useEffect(() => {
    let alive = true;
    if (id) db.images.get(id).then((r) => alive && setBlob(r?.blob));
    return () => {
      alive = false;
    };
  }, [id]);
  return blob;
}
