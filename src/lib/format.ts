/** أرقام إنجليزي بفاصلة الآلاف: 10,500 */
export const money = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export const when = (t: number) =>
  new Date(t).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
