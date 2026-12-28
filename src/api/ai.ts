import { queryOptions } from "@tanstack/react-query";

import { account } from "./account";
import { queryKeys } from "./query-keys";

/** Whether forms may offer "Fill in with AI"; the server decides by having a provider key */
export const aiCapabilitiesQuery = () =>
  queryOptions({
    queryKey: queryKeys.ai,
    queryFn: ({ signal }) => account.getAiCapabilities(signal),
    staleTime: 60 * 60 * 1000,
  });

/** Time for a model to answer, above the API's own provider timeout */
export const AI_TIMEOUT_MS = 35_000;
