import { navigate, usePath } from "./router";
export const usePathname = usePath;
export function useRouter() {
  return { push: navigate, replace: navigate, back: () => history.back(), refresh: () => {}, prefetch: () => {} };
}
