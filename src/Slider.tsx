import type { ComponentProps } from "react";
import { motion, useReducedMotion } from "motion/react";
export function Slider(props: ComponentProps<"input">) {
  const progress =
    ((Number(props.value) - Number(props.min)) /
      (Number(props.max) - Number(props.min))) *
      100 +
    "%";
  const reduce = useReducedMotion();
  const transition = reduce
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 460, damping: 32 };
  return (
    <span className="slider">
      <span className="rail">
        <motion.span
          className="fill"
          initial={false}
          animate={{ width: progress }}
          transition={transition}
        />
        {props.max === "3" &&
          [0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="tick"
              style={{ left: (i * 100) / 3 + "%" }}
            />
          ))}
        <motion.span
          className="thumb"
          initial={false}
          animate={{ left: progress }}
          transition={transition}
        />
      </span>
      <input {...props} type="range" />
    </span>
  );
}
