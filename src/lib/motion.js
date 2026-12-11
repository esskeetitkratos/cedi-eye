export const spring = { type: 'spring', stiffness: 380, damping: 32, mass: 0.8 };
export const easeOut = [0.16, 1, 0.3, 1];

export const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.03, delayChildren: 0.04 } },
};

export const itemVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: spring },
};
