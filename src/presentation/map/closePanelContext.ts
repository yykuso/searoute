import { createContext } from 'react';

/** 開いているパネル（ControlPanel）を、中の部品から閉じる */
export const ClosePanelContext = createContext<() => void>(() => {});
