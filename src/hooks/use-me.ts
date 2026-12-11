import { useQuery } from "@tanstack/react-query";

import { meQuery, type Me } from "@/lib/data";

/** The signed-in, approved person. Only for screens under the signed-in layout, which loads it first. */
export function useMe(): Me {
  const { data } = useQuery(meQuery);
  if (!data) throw new Error("A bejelentkezett felhasználó adatai nem érhetők el.");
  return data;
}
