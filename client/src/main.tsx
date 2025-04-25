import * as React from 'react';
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

// Note: Temporarily removed StrictMode to debug hook issues
createRoot(rootElement).render(<App />);
