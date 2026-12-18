import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './styles/tokens.css';
import './styles/globals.css';
import { AppProviders, createQueryClient } from './App.jsx';
import { createAppRouter } from './router.jsx';

const queryClient = createQueryClient();
const router = createAppRouter();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
