const KEY = "cheques.code";
export const getCode = () => localStorage.getItem(KEY) ?? "";
export const setCode = (c: string) => localStorage.setItem(KEY, c.trim().toUpperCase());
export const clearCode = () => localStorage.removeItem(KEY);
