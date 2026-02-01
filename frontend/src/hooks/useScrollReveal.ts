import { useEffect, useRef } from 'react';

/**
 * Hook that adds the `.scroll-reveal--visible` class to the element
 * when it enters the viewport (IntersectionObserver, threshold 0.1).
 * The element should have the `.scroll-reveal` CSS class for the initial hidden state.
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Small delay so the browser paints the initial hidden state first,
    // ensuring the CSS transition actually fires when the class is added.
    const raf = requestAnimationFrame(() => {
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            el.classList.add('scroll-reveal--visible');
            observer.unobserve(el);
          }
        },
        { threshold: 0.1 },
      );

      observer.observe(el);

      // Store cleanup ref
      (el as any).__scrollRevealObserver = observer;
    });

    return () => {
      cancelAnimationFrame(raf);
      const obs = (el as any).__scrollRevealObserver as IntersectionObserver | undefined;
      if (obs) obs.disconnect();
    };
  }, []);

  return ref;
}
