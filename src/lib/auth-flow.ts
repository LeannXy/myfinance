export const pendingRegistrationEmailKey = "otw.pending-registration-email";
export const pendingRegistrationEmailChangedEvent =
  "otw:pending-registration-email-changed";
export const pendingRegistrationStorageError = "__otw_session_storage_unavailable__";

export function getPendingRegistrationEmail() {
  try {
    return sessionStorage.getItem(pendingRegistrationEmailKey) ?? "";
  } catch (error) {
    if (error instanceof DOMException) {
      return pendingRegistrationStorageError;
    }
    throw error;
  }
}

export function subscribeToPendingRegistrationEmail(onChange: () => void) {
  window.addEventListener(pendingRegistrationEmailChangedEvent, onChange);
  return () =>
    window.removeEventListener(pendingRegistrationEmailChangedEvent, onChange);
}
