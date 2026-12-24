import { Navigate, Route, Routes } from "react-router";
import App from "../App";

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<App />} />
      <Route path="/seller" element={<App />} />
      <Route path="/admin" element={<App />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppRoutes;
