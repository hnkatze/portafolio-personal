'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  animate,
  useInView,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';

export interface CountUpProps {
  readonly to: number;
  readonly from?: number;
  readonly suffix?: string;
  readonly prefix?: string;
  readonly duration?: number;
  readonly className?: string;
  readonly format?: (value: number) => string;
}

const defaultFormat = (value: number): string => {
  if (Math.abs(value) > 999) {
    return new Intl.NumberFormat('en-US').format(value);
  }
  return String(value);
};

export function CountUp({
  to,
  from = 0,
  suffix = '',
  prefix = '',
  duration = 1.5,
  className,
  format,
}: CountUpProps) {
  const shouldReduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });

  const motionValue = useMotionValue(from);
  // Start from the real value so the server HTML (crawlers, link previews,
  // no-JS visitors, the first paint before hydration) never shows "0".
  const [display, setDisplay] = useState<number>(to);
  const checked = useRef(false);
  const armed = useRef(false);

  // Before the first client paint: if the counter is still off screen, reset
  // it to `from` so it counts up when it scrolls in. If it is already visible,
  // leave the real value in place (resetting it would flash to 0).
  useLayoutEffect(() => {
    if (checked.current) {
      return;
    }
    checked.current = true;

    const el = ref.current;
    if (shouldReduceMotion || !el) {
      return;
    }

    const rect = el.getBoundingClientRect();
    const visible = rect.top < window.innerHeight && rect.bottom > 0;
    if (!visible) {
      armed.current = true;
      motionValue.set(from);
      setDisplay(from);
    }
  }, [shouldReduceMotion, from, motionValue]);

  useEffect(() => {
    if (!inView || !armed.current) {
      return;
    }

    if (shouldReduceMotion) {
      setDisplay(to);
      return;
    }

    const controls = animate(motionValue, to, {
      duration,
      ease: [0.25, 0.46, 0.45, 0.94],
    });

    const unsubscribe = motionValue.on('change', (v) => {
      setDisplay(Math.round(v));
    });

    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [inView, shouldReduceMotion, to, duration, motionValue]);

  const formatter = format ?? defaultFormat;

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatter(display)}
      {suffix}
    </span>
  );
}
