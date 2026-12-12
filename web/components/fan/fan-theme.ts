// Accentul zonei fanilor: violetul fan page-urilor din dashboard (FAN_COLOR, #7a5cd6).
// Suprascrie variabilele din globals.css doar sub elementul care primește clasele, deci bg-brand, text-brand,
// butoanele și inelul de focus devin violete pe /fan, iar celelalte zone rămân la fel.
// Când apare --role-fan în globals.css, se schimbă doar aici.
export const FAN_ACCENT =
  "[--brand:#7a5cd6] [--fan:#7a5cd6] [--primary:#7a5cd6] [--primary-foreground:#ffffff] [--ring:#7a5cd6]";
