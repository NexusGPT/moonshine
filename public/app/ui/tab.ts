/** what this tab keeps for a reload, by page; a window that stores nothing opens afresh */
export const tabOf = (page: string) => ({
  get: (key: string) => {
    try {
      return sessionStorage.getItem(`app.${page}.${key}`) || "";
    } catch {
      return "";
    }
  },
  put: (key: string, v: string) => {
    try {
      sessionStorage.setItem(`app.${page}.${key}`, v);
    } catch {
      /* private window: nothing to keep */
    }
  }
});
