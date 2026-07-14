import { createContext, useContext } from "react";

interface MobileMenuContextValue {
  open: () => void;
}

export const MobileMenuContext = createContext<MobileMenuContextValue>({
  open: () => {},
});

export function useMobileMenu(): MobileMenuContextValue {
  return useContext(MobileMenuContext);
}
