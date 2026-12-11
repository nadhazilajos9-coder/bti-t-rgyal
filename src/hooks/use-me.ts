
import { useQuery } from "@tanstack/react-query";

import { meQuery } from "@/lib/data";

/**
 * A bejelentkezett felhasználó adatai.
 * A betöltést és a hibát a hívó komponens kezeli.
 */
export function useMe() {
  return useQuery(meQuery);
}
