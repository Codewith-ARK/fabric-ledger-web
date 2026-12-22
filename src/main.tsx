import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { App } from './app/App';
import { AuthGate } from './infrastructure/auth/AuthGate';
import 'antd/dist/reset.css';
import '@fontsource-variable/inter';
import './app/styles.css';
import './app/styles/refinement.css';
import './app/styles/density.css';

const router = createBrowserRouter([{ path: '/*', element: <AuthGate><App /></AuthGate> }]);
const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
createRoot(root).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
