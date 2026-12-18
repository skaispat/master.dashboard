import hotToast from "react-hot-toast"

// Billet's toast API ({ title, description, variant }) on top of the Master's react-hot-toast
// <Toaster /> (mounted once in App.jsx), so toasts look and sit the same as in every module.
export function toast({ title, description, variant = "default" }) {
  const message = description ? `${title ? `${title}: ` : ""}${description}` : title
  return variant === "destructive" ? hotToast.error(message) : hotToast.success(message)
}

export const useToast = () => ({ toast })

// Kept so existing code calling window.toast(...) keeps working
if (typeof window !== "undefined") window.toast = toast
