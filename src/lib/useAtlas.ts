import { useEffect, useState } from "react";
import { loadAtlas } from "./data";
import type { AtlasData } from "./types";

export function useAtlas(): AtlasData | null {
  const [d, setD] = useState<AtlasData | null>(null);
  useEffect(() => { loadAtlas().then(setD); }, []);
  return d;
}
