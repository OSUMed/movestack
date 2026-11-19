import { createTheme } from '@mui/material/styles';

// Shared design tokens. Component-specific layout belongs in CSS Modules.
export const theme = createTheme({
  cssVariables: true,
  colorSchemes: { light: true, dark: true },
  palette: {
    primary: { main: '#2e7d6b' },
    secondary: { main: '#e07a3f' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily:
      'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    h1: { fontWeight: 700 },
  },
});
