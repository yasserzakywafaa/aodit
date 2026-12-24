import {
  updateUserInDb,
} from "../models/mongoDb/index";
import { NextFunction, Request, Response } from "express";
import { SubscriptionPlanEnum, User } from "../models/types";

import CONFIG from "./../config";
import { GoogleAnalyticsPayload } from "src/models/types/googleAnalystics";
import Stripe from "stripe";
import axios from "axios";
import { getUserDataById } from "../utils/fetchData";

const {
  IS_DEV,
  STRIPE_TEST_PUB_KEY,
  STRIPE_TEST_SECRET_KEY,
  STRIPE_TEST_WEBHOOK_SECRET,
  STRIPE_LIVE_PUB_KEY,
  STRIPE_LIVE_SECRET_KEY,
  STRIPE_LIVE_WEBHOOK_SECRET,
  GOOGLE_ANALYTICS_MEASUREMENT_ID,
  GOOGLE_ANALYTICS_API_SECRET,
} = CONFIG;

const secretKey = IS_DEV ? STRIPE_TEST_SECRET_KEY : STRIPE_LIVE_SECRET_KEY;

const webhookSecret = IS_DEV
  ? STRIPE_TEST_WEBHOOK_SECRET
  : STRIPE_LIVE_WEBHOOK_SECRET;

const stripe = new Stripe(secretKey ?? "", {
  typescript: true,
});

/** The signed-in user (set by authMiddleware via the API guard). */
const authedUser = (request: Request): User | undefined =>
  (request as Request & { user?: User }).user;
const authedUserId = (request: Request): string =>
  String(authedUser(request)?._id ?? "");

export const config = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  const publishableKey = IS_DEV ? STRIPE_TEST_PUB_KEY : STRIPE_LIVE_PUB_KEY;
  try {
    response.status(200).json({ publishableKey });
  } catch (error) {
    console.error("❌ Failed to get Stripe Publishable Key!", {
      error,
    });
    next(error);
  }
};

export const getPricesList = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const pricesList = await stripe.prices.list({
      active: true,
    });

    response.status(200).json(pricesList.data);
  } catch (error) {
    console.error("❌ Failed to get Stripe Prices list!", {
      error,
    });
    next(error);
  }
};

export const getProductsListWithPrices = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // Get all active Products List
    const products = await stripe.products.list({
      active: true,
    });

    // Get Prices list for each Product
    let prices: Stripe.Price[] = [];
    for (let item = 0; item < products.data.length; item++) {
      const product: Stripe.Product = products.data[item];

      const pricesList = await stripe.prices.list({
        product: product.id,
        active: true,
      });

      prices = [...prices, ...pricesList.data];
    }

    // Merge Products list with prices
    const productsWithPrices = products.data.map((product) => {
      return {
        ...product,
        prices: prices.filter((price) => price.product === product.id),
      };
    });

    response.status(200).json(productsWithPrices);
  } catch (error) {
    console.error("❌ Failed to get Stripe Product with Prices!", {
      error,
    });
    next(error);
  }
};

export const createCheckoutSession = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  const {
    priceId,
    subscriptionPlan,
    success_url,
    cancel_url,
    googleAnalyticsClientId,
    excludeFromAnalytics,
  } = request.body?.metadata ?? {};
  // Always the signed-in user, never a client-supplied id.
  const userId = authedUserId(request);
  if (!userId) {
    response.status(401).json({ message: "Unauthorized" });
    return;
  }
  // Kept on the subscription so the purchase sent from the invoice webhook is skipped too.
  const analyticsOptOut: Record<string, string> =
    excludeFromAnalytics === true ? { excludeFromAnalytics: "true" } : {};
  const user = await getUserDataById(userId);

  try {
    // Create a new Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price: priceId,
          adjustable_quantity: {
            enabled: false,
          },
          quantity: 1,
        },
      ],
      mode: "subscription",
      ui_mode: "hosted",
      // {CHECKOUT_SESSION_ID} is a string literal; do not change it!
      // the actual Session ID is returned in the query parameter when your customer
      // is redirected to the success page.
      success_url,
      cancel_url,
      client_reference_id: userId,
      metadata: {
        userId,
        subscriptionPlan,
        googleAnalyticsClientId,
        ...analyticsOptOut,
      },
      customer: user.stripeCustomerId ?? undefined,
      subscription_data: {
        metadata: {
          userId,
          subscriptionPlan,
          googleAnalyticsClientId,
          ...analyticsOptOut,
        },
      },
      expand: ["subscription"],
    });

    if (CONFIG.IS_PROD && excludeFromAnalytics !== true) {
      try {
        // Send current session to Google Analytics
        const timeStamp = session.created * 1000;
        const totalAmount = session.amount_total
          ? session.amount_total / 100
          : 0;
        const payload: GoogleAnalyticsPayload = {
          timestamp_micros: timeStamp,
          client_id: googleAnalyticsClientId || "1234567890.987654321",
          non_personalized_ads: true,
          events: [
            {
              name: "begin_checkout",
              params: {
                debug_mode: true,
                value: totalAmount,
                affiliation: undefined,
                transaction_id: undefined,
                currency: session.currency ?? "eur",
                event_timestamp: timeStamp,
                items: [
                  {
                    item_name: subscriptionPlan, // Plan name
                    item_id: priceId,
                    price: totalAmount,
                    quantity: 1,
                    item_category: "Subscription", // Optional: Category of the product
                  },
                ],
              },
            },
          ],
        };
        await sendToGoogleAnalytics(payload);
      } catch (error) {
        console.error(
          `❌  Failed to send session data to Google Analytics!`,
          error,
        );
      }
    }

    console.log("ℹ️  createCheckoutSession:>>>", { user, session });

    response.json({ sessionId: session.id, url: session.url });
  } catch (error) {
    console.error(`❌  Failed to Create Checkout Session!`, { error });
    const errorAny = error as any;

    response.status(500).json({ error: errorAny.message as any });
  }
};

export const webhook = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  const signature = request.headers["stripe-signature"];
  // An empty secret would let anyone sign events, so refuse to process any.
  if (!webhookSecret) {
    console.error("❌ Stripe webhook secret is not configured; rejecting webhook.");
    response.status(503).json({ message: "Webhook not configured" });
    return;
  }
  if (typeof signature !== "string" || signature.length === 0) {
    response.status(400).json({ message: "Missing Stripe signature" });
    return;
  }
  if (!Buffer.isBuffer(request.body)) {
    // Signature checks need the raw body; a parsed body means a routing mistake.
    console.error("❌ Stripe webhook received a parsed body; the raw-body route must run first.");
    response.status(400).json({ message: "Invalid payload" });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(request.body, signature, webhookSecret);
  } catch (error) {
    console.error("❌ Failed to verify Webhook signature!", (error as Error)?.message);
    response.status(400).json({ message: "Invalid signature" });
    return;
  }

  try {
    await handleWebhookEvents(event);
    response.json({ received: true });
  } catch (error) {
    console.error("❌ Failed to handle Webhook event!", { type: event.type, id: event.id, error });
    // 500 so Stripe retries the event.
    response.status(500).json({ message: "Webhook handler failed" });
  }
};

export const handleWebhookEvents = async (
  event: Stripe.Event,
): Promise<void> => {
  const { type, data } = event;
  let session: Stripe.Checkout.Session;
  let subscription: Stripe.Subscription;
  let invoice: Stripe.Invoice;
  let paymentMethod: Stripe.PaymentMethod;

  switch (type) {
    // Checkout Session
    case "checkout.session.async_payment_failed":
      session = data.object;
      console.log(
        "❌ webhook:>>> checkout.session.async_payment_failed!",
        session,
      );
      return;
    case "checkout.session.async_payment_succeeded":
      session = data.object;
      console.log(
        "✅  webhook:>>> checkout.session.async_payment_succeeded!",
        session,
      );
      return;
    case "checkout.session.completed":
      session = data.object;
      console.log("✅ webhook:>>>checkout.session.completed!", session);
      return;
    case "checkout.session.expired":
      session = data.object;
      console.log("⚠️ webhook:>>> checkout.session.expired!", session);
      return;

    // Customer Subscription
    case "customer.subscription.created":
      subscription = data.object;
      console.log(
        "✅ webhook:>>> customer.subscription.created!",
        subscription,
      );
      return;
    case "customer.subscription.deleted":
      subscription = data.object;
      console.log(
        "✅  webhook:>>> customer.subscription.deleted!",
        subscription,
      );
      return;
    case "customer.subscription.paused":
      subscription = data.object;
      console.log(
        "⏸️  webhook:>>> customer.subscription.paused!",
        subscription,
      );
      return;
    case "customer.subscription.resumed":
      subscription = data.object;
      console.log(
        "✅  webhook:>>> customer.subscription.resumed!",
        subscription,
      );
      return;
    case "customer.subscription.trial_will_end":
      subscription = data.object;
      console.log(
        "⚠️ webhook:>>> customer.subscription.trial_will_end!",
        subscription,
      );
      return;
    case "customer.subscription.updated":
      subscription = data.object;
      console.log(
        "✅  webhook:>>> customer.subscription.updated!",
        subscription,
      );
      return;

    // Invoice
    case "invoice.payment_action_required":
      invoice = data.object;
      console.log("⚠️ webhook:>>> payment_action_required!", invoice);
      return;
    case "invoice.payment_failed":
      invoice = data.object;
      console.log("❌ webhook:>>> invoice.payment_failed!", invoice);
      return;
    case "invoice.payment_succeeded":
      invoice = data.object;
      console.log("✅ webhook:>>> invoice.payment_succeeded!", invoice);
      if (invoice.paid) {
        try {
          await handleUpdateUserSubscription(invoice);
        } catch (error) {
          console.error(`❌  Failed to update user subscription!`, error);
        }

        if (CONFIG.IS_PROD) {
          try {
            await handleSendSubscriptionToGoogleAnalytics(invoice);
          } catch (error) {
            console.error(
              `❌  Failed to send subscription to Google Analytics!`,
              error,
            );
          }
        }
      }

      return;

    // Payment Method
    case "payment_method.automatically_updated":
      paymentMethod = data.object;
      console.log(
        "✅ webhook:>>> payment_method.automatically_updated!",
        paymentMethod,
      );
      return;
    case "payment_method.updated":
      paymentMethod = data.object;
      console.log("✅ webhook:>>> payment_method.updated!", paymentMethod);
      return;
  }

  return undefined;
};

export const handleUpdateUserSubscription = async (
  invoice: Stripe.Invoice,
): Promise<void> => {
  const subscriptionId = invoice.subscription;
  if (!subscriptionId) {
    console.error(`❌  'subscriptionId' is required!`);
    return;
  }

  try {
    const subscription = await stripe.subscriptions.retrieve(
      subscriptionId as string,
    );
    const subscriptionItem = subscription.items.data[0];

    console.log(`ℹ️ handleUpdateUserSubscription:>>> 1️⃣`, {
      invoice,
      subscriptionId,
      subscription,
      subscriptionItem,
    });

    const user = await getUserDataById(subscription.metadata.userId);
    const planName =
      subscription.metadata.subscriptionPlan.toUpperCase() as SubscriptionPlanEnum;
    const plansWithApiAccess = [
      SubscriptionPlanEnum.Basic,
      SubscriptionPlanEnum.Essential,
      SubscriptionPlanEnum.Premium,
    ];
    const planHasApiAccess = plansWithApiAccess.includes(planName);

    const userInfoToUpdate: Partial<User> = {
      isPaidUser: true,
      projectCount: 0, // Reset general count on new/renewed subscription
      subscription: {
        id: subscriptionId as string,
        type: subscription.metadata.subscriptionPlan as SubscriptionPlanEnum,
        startDate: new Date(subscription.current_period_start * 1000),
        endDate: new Date(subscription.current_period_end * 1000),
        maxProjectsAllowed: CONFIG[`MAX_PROJECTS_LIMIT_${planName}`], // General project limit
        paymentHistory: [
          ...(user.subscription?.paymentHistory || []), // Preserve existing history
          {
            transactionId: `${invoice.id}`,
            amount: invoice.total,
            currency: invoice.currency,
            date: new Date(),
          },
        ],
        paymentStatus: "paid",
        plan: subscriptionItem.plan,
        price: subscriptionItem.price,
        api: planHasApiAccess
          ? {
              apiAccessAllowed: true,
              apiKey: user.subscription?.api?.apiKey ?? "",
            }
          : user.subscription?.api // If no API access, check if user had it before
            ? {
                // Denying API Access but user had it before
                ...user.subscription.api,
                apiAccessAllowed: false,
              }
            : undefined, // If no API access and user never had it, keep api field undefined
      },
      stripeCustomerId: invoice.customer as string,
    };

    console.log("handleUpdateUserSubscription:>>> 2️⃣", {
      user,
      planName,
      userInfoToUpdate,
      paymentHistory: userInfoToUpdate.subscription?.paymentHistory?.[0],
    });

    await updateUserInDb(subscription.metadata.userId, {
      ...userInfoToUpdate,
    });
  } catch (error) {
    console.error(`❌  Failed to update User Subscription!`, { error });
    return;
  }
};

export const handleSendSubscriptionToGoogleAnalytics = async (
  invoice: Stripe.Invoice,
): Promise<void> => {
  const subscriptionId = invoice.subscription as string;
  const totalAmount = invoice.total / 100;
  if (!subscriptionId) {
    console.error(`❌  'subscriptionId' is required!`);
    return;
  }
  if (invoice.subscription_details?.metadata?.excludeFromAnalytics === "true") return;
  const payload: GoogleAnalyticsPayload = {
    timestamp_micros: invoice.created * 1000,
    client_id:
      invoice.subscription_details?.metadata?.googleAnalyticsClientId ||
      "1234567890.987654321",
    non_personalized_ads: true,
    events: [
      {
        name: "purchase",
        params: {
          debug_mode: true,
          value: totalAmount,
          affiliation: "Stripe",
          currency: invoice.currency,
          transaction_id: subscriptionId,
          event_timestamp: invoice.created * 1000,
          items: [
            {
              item_name:
                invoice.subscription_details?.metadata?.subscriptionPlan ??
                "Premium", // Plan name
              item_id: subscriptionId,
              price: totalAmount,
              quantity: 1,
              item_category: "Subscription", // Optional: Category of the product
            },
          ],
        },
      },
    ],
  };
  await sendToGoogleAnalytics(payload);
};

export const sendToGoogleAnalytics = async (
  payload: GoogleAnalyticsPayload,
): Promise<void> => {
  const POST_URL = CONFIG.GOOGLE_ANALYTICS_TRACKING_URL(
    GOOGLE_ANALYTICS_MEASUREMENT_ID ?? "",
    GOOGLE_ANALYTICS_API_SECRET ?? "",
  );

  console.log("✅ sendToGoogleAnalytics:>>>", POST_URL, payload);

  try {
    const response = await axios.post(POST_URL, payload);
    console.log("ℹ️ GA4 Response:>>>", {
      response: response,
      responseData: response.data,
    });
  } catch (error) {
    console.error(`❌  Failed to send subscription data to Google Analytics!`, {
      error,
    });
    return;
  }
};

export const getCheckoutSessionData = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  const sessionId = request.query.sessionId as string;
  const userId = authedUserId(request);
  if (!sessionId || typeof sessionId !== "string") {
    response.status(400).json({ message: "❌ 'sessionId' is required!" });
    return;
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["invoice", "subscription"],
    });
    // Only the user who started the checkout may read it.
    const sessionUserId = session.client_reference_id ?? session.metadata?.userId;
    if (!sessionUserId || sessionUserId !== userId) {
      response.status(404).json({ message: "Not found" });
      return;
    }
    const user = await getUserDataById(userId);
    const subscription = session.subscription as Stripe.Subscription;
    const subscriptionItem = subscription.items.data[0];

    response.status(200).json({ session, subscriptionItem, user });
  } catch (error) {
    console.error("❌ Failed to get the Session data!", {
      error,
    });
    next(error);
  }
};

/**
 * The subscription is the signed-in user's. Stripe metadata (set by the
 * server at checkout) decides when present; the id on the profile is only a
 * fallback for subscriptions without metadata (users can't edit it).
 */
const ownsSubscription = (request: Request, subscription: Stripe.Subscription): boolean => {
  const user = authedUser(request);
  const userId = authedUserId(request);
  if (!user || !userId) return false;
  if (subscription.metadata?.userId) return subscription.metadata.userId === userId;
  return !!user.subscription?.id && user.subscription.id === subscription.id;
};

export const getSubscriptionDetails = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  const subscriptionId = request.query.subscriptionId as string;
  if (!subscriptionId || typeof subscriptionId !== "string") {
    response.status(400).json({ message: "❌ 'subscriptionId' is required!" });
    return;
  }

  try {
    const subscription: Stripe.Subscription =
      await stripe.subscriptions.retrieve(subscriptionId);
    if (!ownsSubscription(request, subscription)) {
      response.status(404).json({ message: "Not found" });
      return;
    }

    response.status(200).json(subscription);
  } catch (error) {
    response
      .status(500)
      .json({ message: "❌ Failed to get user information!" });
  }
};

export const cancelSubscription = async (
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> => {
  const { subscriptionId, userProjectCount } = request.body ?? {};
  // Always the signed-in user, never a client-supplied id.
  const userId = authedUserId(request);
  if (!subscriptionId || typeof subscriptionId !== "string") {
    response.status(400).json({ message: "❌ 'subscriptionId' is required!" });
    return;
  }
  const user = authedUser(request);

  if (!user || !userId) {
    response.status(401).json({ message: "Unauthorized" });
    return;
  }

  console.log("ℹ️ cancelSubscription:>>> request.body>>>", {
    subscriptionId,
    userId,
    userProjectCount,
  });

  try {
    const current = await stripe.subscriptions.retrieve(subscriptionId);
    if (!ownsSubscription(request, current)) {
      response.status(404).json({ message: "Not found" });
      return;
    }
    const cancelSubscription = await stripe.subscriptions.update(
      subscriptionId,
      {
        cancel_at_period_end: true,
      },
    );

    // Update User Data
    const updatedUserData: Partial<User> = {
      isPaidUser: false,
      projectCount: userProjectCount,
      subscription: {
        id: cancelSubscription.id,
        type: SubscriptionPlanEnum.Free,
        startDate: new Date(),
        endDate: new Date(),
        paymentStatus: "unpaid",
        plan: cancelSubscription.items.data[0].plan,
        price: cancelSubscription.items.data[0].price,
        maxProjectsAllowed: CONFIG.MAX_PROJECTS_LIMIT_FREE,
        api: user.subscription?.api ?? undefined,
      },
    };

    console.log("ℹ️ cancelSubscription", {
      maxProjectsAllowed: updatedUserData.subscription?.maxProjectsAllowed,
    });
    const updatedUser = await updateUserInDb(userId, updatedUserData);

    console.log("ℹ️ cancelSubscription", {
      cancelSubscription,
      updatedUserData,
    });

    response.json({ cancelSubscription, updatedUser });
  } catch (error) {
    console.error("❌ Failed to Cancel Subscription!", {
      error,
    });
    response.status(500).json({ error: "❌ Failed to Cancel Subscription!" });
  }
};

const PaymentsController = {
  config,
  webhook,
  getPricesList,
  getProductsListWithPrices,
  createCheckoutSession,
  getCheckoutSessionData,
  getSubscriptionDetails,
  cancelSubscription,
  handleWebhookEvents,
};

export default PaymentsController;
