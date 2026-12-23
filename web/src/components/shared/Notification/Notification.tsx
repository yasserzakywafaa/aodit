import { isValidElement, type ReactNode } from "react";
import { toast } from "sonner";
import { useAppDirection } from "@yasserzakywafaa/client-core/web/i18n";

import { useAppResolvedThemeMode } from "src/application/hooks/useAppResolvedThemeMode";
import { Toaster } from "../toast/Toaster";

interface NotificationToast {
  content: ReactNode;
  type?: `${ToastTypes}`;
}

export enum ToastTypes {
  Info = "info",
  Error = "error",
  Success = "success",
  Warning = "warning",
  Default = "default",
}

/** Where toasts appear. Mounted once in AppContent, so a toast outlives a page change. */
export const Notification = () => (
  <Toaster theme={useAppResolvedThemeMode()} dir={useAppDirection()} radius={0} />
);

export const Notify = ({ content, type = ToastTypes.Default }: NotificationToast) => {
  // API errors can carry anything as their message; it is shown as text, never as HTML.
  const message = isValidElement(content) ? content : String(content ?? "");

  return type === "default" ? toast(message) : toast[type](message);
};
