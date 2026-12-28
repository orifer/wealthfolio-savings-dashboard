import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AddonContext, AddonEnableFunction, UnlistenFn } from "@wealthfolio/addon-sdk";
import { SAVINGS_DATA_QUERY_KEY } from "./hooks/useSavingsData";
import { SavingsDashboardPage } from "./pages/SavingsDashboardPage";

let addonCtx: AddonContext | undefined;

const SavingsDashboardRoute = () => (
  <QueryClientProvider client={addonCtx!.api.query.getClient() as QueryClient}>
    <SavingsDashboardPage ctx={addonCtx!} />
  </QueryClientProvider>
);

const enable: AddonEnableFunction = (ctx) => {
  addonCtx = ctx;

  ctx.router.add({
    id: "savings-dashboard",
    path: "/addons/savings-dashboard",
    component: SavingsDashboardRoute,
  });

  let unlisten: UnlistenFn | undefined;
  let disabled = false;

  void ctx.api.events.portfolio
    .onUpdateComplete(() => {
      const client = ctx.api.query.getClient() as QueryClient;
      void client.invalidateQueries({ queryKey: SAVINGS_DATA_QUERY_KEY });
    })
    .then((fn) => {
      if (disabled) {
        fn();
      } else {
        unlisten = fn;
      }
    })
    .catch((err) => {
      ctx.api.logger.warn(`Could not subscribe to portfolio updates: ${String(err)}`);
    });

  ctx.onDisable(() => {
    disabled = true;
    unlisten?.();
    unlisten = undefined;
    addonCtx = undefined;
  });
};

export default enable;
