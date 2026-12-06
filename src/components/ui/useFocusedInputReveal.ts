import { createContext, useCallback, useContext, useEffect, useRef, type RefObject } from "react";
import {
  Keyboard,
  Platform,
  TextInput,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from "react-native";

// Room left between the focused field and the keyboard (or the bottom of the scroll area).
const REVEAL_MARGIN = 24;
// The scroll area shrinks a moment after the keyboard opens (see useKeyboardOverlap), so
// measuring again after it settles catches the final size.
const REVEAL_DELAYS_MS = [80, 260];

const RevealContext = createContext<(() => void) | null>(null);

export const FocusedInputRevealProvider = RevealContext.Provider;

/** Called by text fields when they gain focus, so a field focused under the keyboard scrolls into view. */
export function useRevealFocusedInput() {
  return useContext(RevealContext);
}

/**
 * Keeps the focused text field above the keyboard inside a scroll view. Android doesn't scroll to
 * the focused field once the screen has been padded for the keyboard, and iOS sometimes stops short.
 */
export function useFocusedInputReveal(scrollRef: RefObject<ScrollView | null>) {
  const offsetRef = useRef(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const revealNow = useCallback(() => {
    const scrollView = scrollRef.current;
    const scrollNode = scrollView?.getNativeScrollRef();
    const keyboard = Keyboard.metrics();
    const input = TextInput.State.currentlyFocusedInput();
    if (!scrollView || !scrollNode || !keyboard || !input) {
      return;
    }

    scrollNode.measureInWindow((_scrollX, scrollTop, _scrollWidth, scrollHeight) => {
      input.measureInWindow((_x, inputTop, _width, inputHeight) => {
        if (scrollHeight <= 0 || inputHeight <= 0) {
          return;
        }
        const visibleTop = scrollTop + REVEAL_MARGIN;
        const visibleBottom = Math.min(scrollTop + scrollHeight, keyboard.screenY) - REVEAL_MARGIN;
        const inputBottom = inputTop + inputHeight;
        if (inputBottom <= visibleBottom || inputTop < visibleTop) {
          return;
        }
        // A tall field (a long answer) is lined up by its top so the cursor's line stays in view.
        const delta = Math.min(inputBottom - visibleBottom, inputTop - visibleTop);
        if (delta > 1) {
          scrollView.scrollTo({ y: offsetRef.current + delta, animated: true });
        }
      });
    });
  }, [scrollRef]);

  const reveal = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = REVEAL_DELAYS_MS.map((delay) => setTimeout(revealNow, delay));
  }, [revealNow]);

  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", reveal);
    return () => {
      subscription.remove();
      timersRef.current.forEach(clearTimeout);
    };
  }, [reveal]);

  const trackScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsetRef.current = event.nativeEvent.contentOffset.y;
  }, []);

  return { reveal, trackScroll };
}

/** Android's back button closes the keyboard but leaves the cursor blinking in the field. */
export function useBlurInputOnKeyboardHide() {
  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }
    const subscription = Keyboard.addListener("keyboardDidHide", () => {
      TextInput.State.currentlyFocusedInput()?.blur();
    });
    return () => subscription.remove();
  }, []);
}

/**
 * Responder props for a screen's root: a tap on anything that doesn't handle touches itself
 * closes the keyboard and takes the cursor out of the field.
 */
export const dismissKeyboardOnTap = {
  onStartShouldSetResponder: () => TextInput.State.currentlyFocusedInput() != null,
  onResponderRelease: () => Keyboard.dismiss(),
} as const;
