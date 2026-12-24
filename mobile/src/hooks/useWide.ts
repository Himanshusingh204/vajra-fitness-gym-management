import { useWindowDimensions } from 'react-native';

// Room for the sidebar: the Windows app, and tablets held sideways.
export const useWide = () => useWindowDimensions().width >= 900;
