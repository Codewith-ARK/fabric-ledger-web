import { createContext, useContext } from 'react';
import type { Preferences } from '../features/preferences/domain';
export const PreferencesContext = createContext<Preferences | undefined>(undefined);
export const usePreferences = () => useContext(PreferencesContext);
