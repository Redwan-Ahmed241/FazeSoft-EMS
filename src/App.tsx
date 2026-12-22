import { RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { router } from "./routes";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { BrandProvider } from "./context/BrandContext";

export default function App() {
  return (
    <ThemeProvider>
      <BrandProvider>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster position="top-right" richColors />
      </AuthProvider>
      </BrandProvider>
    </ThemeProvider>
  );
}
