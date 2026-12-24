import {
  Notify,
  ToastTypes,
} from "src/components/shared/Notification/Notification";
import { Price, Product } from "@yasserzakywafaa/client-core";
import { SubscriptionPlanEnum, User } from "src/shared/types/user";
import axios, { AxiosResponse } from "axios";

import END_POINTS from "src/application/shared/endpoints";
import { PaymentStore } from "./store";
import i18n from "src/i18n/init";
import { getAxiosError } from "src/shared/utils/getAxiosError";
import { isRealVisitor } from "src/shared/utils/ga4";
import { isServerRendering } from "@yasserzakywafaa/client-core/web/framework";
import { routes } from "src/application/routes";
import { useApplicationContext } from "src/application/store/Provider";

export interface PaymentManager {
  setUp: () => void;
  handleGetPricesList: () => void;
  handleGetProductsListWithPrices: () => void;
  handleCreateCheckoutSession: (
    priceId: string,
    priceObject: Price,
    plan: SubscriptionPlanEnum,
    user: User | null,
    options?: { mode?: "payment" | "subscription"; credits?: number },
  ) => Promise<void>;
}

export const usePaymentManager = (store: PaymentStore): PaymentManager => {
  const {
    store: {
      state: { trackingInfo },
    },
    manager: { handleIsFetching },
  } = useApplicationContext();

  const setUp = async () => {
    if (isServerRendering()) return;

    handleGetPricesList();
    handleGetProductsListWithPrices();
  };

  const handleGetPricesList = async (): Promise<any> => {
    try {
      const response: AxiosResponse<Price[], Price[]> = await axios.get(
        END_POINTS.PAYMENTS.GET_PRICES_LIST,
        {
          headers: {
            "Content-Type": "application/json",
            "X-Custom-Header": new Date().toISOString(),
          },
        },
      );

      store.setPrices(response.data);

      return response.data;
    } catch (error) {
      getAxiosError(error);
      throw new Error(`❌  Failed to get Stripe Publishable Key!  ${error}`);
    }
  };

  const handleGetProductsListWithPrices = async (): Promise<Product[]> => {
    try {
      const response: AxiosResponse<any> = await axios.get(
        END_POINTS.PAYMENTS.GET_PRODUCTS_LIST_WITH_PRICES,
        {
          headers: {
            "Content-Type": "application/json",
            "X-Custom-Header": new Date().toISOString(),
          },
        },
      );

      store.setProducts(response.data);

      return response.data;
    } catch (error) {
      getAxiosError(error);
      throw new Error(
        `❌  Failed to get Stripe Product with Prices!  ${error}`,
      );
    }
  };

  const handleCreateCheckoutSession = async (
    priceId: string,
    priceObject: Price,
    subscriptionPlan: SubscriptionPlanEnum,
    user: User | null,
    options?: { mode?: "payment" | "subscription"; credits?: number },
  ): Promise<any> => {
    if (!user) return;
    if (isServerRendering()) return;

    try {
      // The server creates the Checkout Session; its page is hosted by Stripe
      const response: AxiosResponse<{ url: string | null }> = await axios.post(
        END_POINTS.PAYMENTS.CREATE_CHECKOUT_SESSION,
        {
          metadata: {
            priceId,
            priceObject,
            subscriptionPlan,
            userId: user._id,
            success_url: `${window.location.origin}${routes.dashboard.billing.paymentStatus(
              "{CHECKOUT_SESSION_ID}",
            )}`,
            cancel_url: `${window.location.href}`,
            googleAnalyticsClientId: trackingInfo.clientId,
            // The server sends begin_checkout/purchase to GA itself: tell it to skip
            // bots and internal browsers, as the page's own tag does.
            excludeFromAnalytics: !isRealVisitor(),
            mode: options?.mode ?? "subscription",
            credits: options?.credits,
          },
          headers: {
            "Content-Type": "application/json",
            "X-Custom-Header": new Date().toISOString(),
          },
        },
      );
      const { url } = response.data;
      if (!url) throw new Error("No checkout URL in the response");

      window.location.assign(url);
    } catch (error) {
      console.error("Error:", error);
      Notify({
        content: i18n.t("page:pricing.checkoutError"),
        type: ToastTypes.Error,
      });
    } finally {
      handleIsFetching(false);
    }
  };

  return {
    setUp,
    handleGetPricesList,
    handleGetProductsListWithPrices,
    handleCreateCheckoutSession,
  };
};
