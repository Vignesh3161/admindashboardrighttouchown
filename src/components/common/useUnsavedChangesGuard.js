import React, { useState, useEffect, useCallback, useRef } from "react";
import ConfirmDialog from "./ConfirmDialog";

/**
 * useUnsavedChangesGuard Hook
 * Guards against losing unsaved changes from:
 * 1. Cancel / Back button in component
 * 2. In-app route changes via HashRouter (sidebar links, browser back/forward)
 * 3. Page reload or closing browser tab (window beforeunload)
 *
 * @param {Object} options
 * @param {boolean} options.isDirty - Whether the form currently has unsaved edits
 * @param {Function} [options.onDiscard] - Optional callback to execute when discard is confirmed
 */
export default function useUnsavedChangesGuard({ isDirty = false, onDiscard } = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const pendingActionRef = useRef(null);
  const pendingHashRef = useRef(null);
  const isNavigatingRef = useRef(false);
  const currentHashRef = useRef(window.location.hash);

  // Keep track of active hash
  useEffect(() => {
    currentHashRef.current = window.location.hash;
  }, []);

  // 1. Browser tab close or page reload guard
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
      return e.returnValue;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isDirty]);

  // 2. Hash routing navigation guard (sidebar clicks, browser back/forward)
  useEffect(() => {
    if (!isDirty) return;

    const handleHashChange = (e) => {
      if (isNavigatingRef.current) {
        // Discard was confirmed; allow navigation through
        isNavigatingRef.current = false;
        return;
      }

      // Revert the hash change to keep user on the current page while modal is shown
      const previousHash = currentHashRef.current;
      const targetHash = window.location.hash;

      if (targetHash !== previousHash) {
        pendingHashRef.current = targetHash;
        // Revert immediately so UI doesn't switch yet
        window.location.hash = previousHash;
        setIsOpen(true);
      }
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, [isDirty]);

  // 3. User clicks Cancel / Back inside the component UI
  const confirmNavigation = useCallback(
    (action) => {
      if (!isDirty) {
        if (typeof action === "function") {
          action();
        }
        return;
      }

      pendingActionRef.current = action;
      setIsOpen(true);
    },
    [isDirty]
  );

  // User confirms "Discard Changes"
  const handleConfirmDiscard = useCallback(() => {
    setIsOpen(false);

    if (onDiscard) {
      onDiscard();
    }

    // Execute pending in-component action
    if (typeof pendingActionRef.current === "function") {
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      action();
      return;
    }

    // Execute pending route/hash navigation
    if (pendingHashRef.current) {
      const targetHash = pendingHashRef.current;
      pendingHashRef.current = null;
      isNavigatingRef.current = true;
      window.location.hash = targetHash;
    }
  }, [onDiscard]);

  // User clicks "Stay on Page"
  const handleCancelDiscard = useCallback(() => {
    setIsOpen(false);
    pendingActionRef.current = null;
    pendingHashRef.current = null;
  }, []);

  // Built-in Dialog component for ease of use
  const DiscardDialog = useCallback(
    () => (
      <ConfirmDialog
        isOpen={isOpen}
        onClose={handleCancelDiscard}
        onConfirm={handleConfirmDiscard}
        title="Discard unsaved changes?"
        description="You have unsaved changes in this form. Leaving or resetting now will permanently discard any modifications."
        impactStatement="All unsaved inputs, file selections, and pending edits will be cleared."
        confirmLabel="Discard Changes"
        cancelLabel="Stay on Page"
        confirmColorScheme="red"
      />
    ),
    [isOpen, handleCancelDiscard, handleConfirmDiscard]
  );

  return {
    isOpen,
    confirmNavigation,
    onConfirmDiscard: handleConfirmDiscard,
    onCancelDiscard: handleCancelDiscard,
    DiscardDialog,
  };
}
